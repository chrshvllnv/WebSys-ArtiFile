const path = require('path');
const prisma = require('../config/prisma');
const { readFileRecord } = require('../utils/file-store');

async function getResources(req, res) {
  const resources = await prisma.resource.findMany({
    where: { isActive: true },
    orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }]
  });

  const grouped = {
    FORM: [],
    MANUAL: [],
    CERTIFICATE: []
  };

  for (const resource of resources) {
    if (grouped[resource.kind]) grouped[resource.kind].push(resource);
  }

  return res.status(200).json({ success: true, data: grouped });
}

async function getEvents(req, res) {
  const events = await prisma.event.findMany({
    where: { isActive: true },
    orderBy: { startAt: 'asc' }
  });

  return res.status(200).json({ success: true, data: events });
}

async function getCulturalGroups(req, res) {
  const groups = await prisma.culturalGroup.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, description: true, logoUrl: true }
  });

  return res.status(200).json({ success: true, data: groups });
}

async function getContactDetails(req, res) {
  const settings = await prisma.setting.findMany({
    where: {
      key: { in: ['contactEmail', 'fbPage', 'telephone', 'systemName', 'officeAddress'] }
    }
  });

  const data = {};
  for (const setting of settings) data[setting.key] = setting.value;

  return res.status(200).json({ success: true, data });
}

async function getResourceFile(req, res) {
  const resource = await prisma.resource.findUnique({
    where: { key: String(req.params.key) }
  });

  if (!resource || !resource.fileKey || !resource.isActive) {
    return res.status(404).json({ success: false, message: 'Resource file not found.' });
  }

  const file = await readFileRecord(resource.fileKey);
  if (!file) {
    return res.status(404).json({ success: false, message: 'Resource file not found.' });
  }

  const extension = path.extname(resource.fileName || resource.fileKey).toLowerCase();
  const mimeTypes = {
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg'
  };

  const asAttachment = String(req.query.download || '') === '1';
  res.setHeader('Content-Type', mimeTypes[extension] || file.mimeType || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `${asAttachment ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(resource.fileName || 'resource')}`
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.send(file.data);
}

module.exports = { getResources, getEvents, getCulturalGroups, getContactDetails, getResourceFile };
