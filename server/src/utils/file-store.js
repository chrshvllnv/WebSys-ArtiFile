const prisma = require('../config/prisma');

// Document bytes live in PostgreSQL so uploads work identically on a local
// server and on ephemeral serverless hosts with no persistent filesystem.
async function saveFile(key, buffer) {
  await prisma.storedFile.create({
    data: { key, data: buffer, mimeType: 'application/octet-stream' }
  });
}

async function readFile(key) {
  const file = await prisma.storedFile.findUnique({ where: { key } });
  return file ? Buffer.from(file.data) : null;
}

module.exports = { saveFile, readFile };
