const readline = require('readline');
const { Writable } = require('stream');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const env = require('../src/config/env');
const { strongPassword } = require('../src/validators/auth');

const prisma = new PrismaClient();

// Echo-suppressing prompt: typed characters are swallowed by a muted output
// stream, while the prompt itself is written directly to stdout.
// Lines are buffered so both prompts work whether input is interactive or piped.
let rl;
let inputClosed = false;
const lineQueue = [];
let lineWaiter = null;

function openPrompt() {
  const mutedOutput = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    }
  });

  rl = readline.createInterface({
    input: process.stdin,
    output: mutedOutput,
    terminal: Boolean(process.stdin.isTTY)
  });

  rl.on('line', (line) => {
    if (lineWaiter) {
      const waiter = lineWaiter;
      lineWaiter = null;
      waiter(line);
    } else {
      lineQueue.push(line);
    }
  });

  rl.on('close', () => {
    inputClosed = true;
    if (lineWaiter) {
      const waiter = lineWaiter;
      lineWaiter = null;
      waiter(null);
    }
  });

  rl.on('error', (error) => {
    if (lineWaiter) {
      const waiter = lineWaiter;
      lineWaiter = null;
      waiter(null);
    }
    throw error;
  });
}

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    process.stdout.write(prompt);

    if (lineQueue.length) {
      const line = lineQueue.shift();
      process.stdout.write('\n');
      resolve(line);
      return;
    }

    if (inputClosed) {
      reject(new Error('Input ended before a password was entered.'));
      return;
    }

    lineWaiter = (line) => {
      process.stdout.write('\n');
      if (line === null) {
        reject(new Error('Input ended before a password was entered.'));
      } else {
        resolve(line);
      }
    };
  });
}

async function verifyLogin(email, password) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`http://127.0.0.1:${env.port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: controller.signal
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || !payload.success) {
      throw new Error(`Live login check failed with HTTP ${response.status}.`);
    }
    return true;
  } catch (error) {
    const offline =
      error.name === 'AbortError' ||
      error.code === 'ECONNREFUSED' ||
      (error.cause && error.cause.code === 'ECONNREFUSED');

    if (offline) {
      console.log('Note: ArtiFile server was not reachable; the live login check was skipped.');
      console.log('The stored hash was still verified locally.');
      return false;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  openPrompt();

  try {
    const password = await askHidden('New admin password (hidden): ');
    const confirmation = await askHidden('Retype new admin password (hidden): ');

    if (password !== confirmation) {
      console.error('Passwords do not match. No changes were made.');
      process.exitCode = 1;
      return;
    }

    const validation = strongPassword.safeParse(password);
    if (!validation.success) {
      console.error('Password does not meet the application requirements:');
      for (const issue of validation.error.issues) {
        console.error(`- ${issue.message}`);
      }
      console.error('No changes were made.');
      process.exitCode = 1;
      return;
    }

    const admin = await prisma.user.findUnique({
      where: { email: env.seedAdminEmail }
    });

    if (!admin) {
      throw new Error(`Admin ${env.seedAdminEmail} does not exist. Run the seed first.`);
    }
    if (admin.role !== 'ADMIN') {
      throw new Error('The configured seed email is not an ADMIN account.');
    }
    if (!admin.isActive) {
      throw new Error('The admin account is deactivated. Reactivate it before changing its password.');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const updated = await prisma.user.update({
      where: { id: admin.id },
      data: { passwordHash },
      select: { id: true, email: true, passwordHash: true }
    });

    const hashMatches = await bcrypt.compare(password, updated.passwordHash);
    if (!hashMatches) {
      await prisma.user.update({
        where: { id: admin.id },
        data: { passwordHash: admin.passwordHash }
      });
      throw new Error('Verification failed. The previous password hash was restored.');
    }

    console.log(`Admin password updated for ${updated.email}.`);
    console.log('Stored as a bcrypt hash (12 rounds); no plain text password was written.');

    const checkedLive = await verifyLogin(updated.email, password);
    if (checkedLive) {
      console.log('Verified: login with the new password succeeded.');
    }
  } finally {
    rl.close();
  }
}

main()
  .catch((error) => {
    console.error(`Failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
