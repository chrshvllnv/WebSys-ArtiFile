const prisma = require('../config/prisma');

// Document bytes live in PostgreSQL so uploads work identically on a local
// server and on ephemeral serverless hosts with no persistent filesystem.
async function saveFile(key, buffer, mimeType = 'application/octet-stream') {
  await prisma.storedFile.create({
    data: { key, data: buffer, mimeType }
  });
}

async function readFile(key) {
  const record = await readFileRecord(key);
  return record ? record.data : null;
}

async function readFileRecord(key) {
  const file = await prisma.storedFile.findUnique({ where: { key } });
  if (!file) return null;
  return { data: Buffer.from(file.data), mimeType: file.mimeType };
}

module.exports = { saveFile, readFile, readFileRecord };
