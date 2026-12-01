const crypto = require('crypto');
const prisma = require('../config/prisma');
const { saveFile } = require('./file-store');
const { generateCertificateDocx } = require('./document-docx');

const FALLBACK = {
  campus: 'Alangilan Campus',
  address: 'Batangas State University TNEU, Alangilan Campus',
  telephone: '425-0139; 425-0143 loc. 2016',
  email: 'cultureandarts.alangilan@g.batstate-u.edu.ph'
};

async function contactSettings() {
  const settings = await prisma.setting.findMany({
    where: { key: { in: ['contactEmail', 'telephone', 'officeAddress'] } }
  });
  const values = {};
  settings.forEach((item) => { values[item.key] = item.value; });
  return {
    address: values.officeAddress || FALLBACK.address,
    telephone: values.telephone || FALLBACK.telephone,
    email: values.contactEmail || FALLBACK.email
  };
}

// Called when the admin approves an application after the audition.
async function issueCertificate(userId, memberFrom = new Date()) {
  const student = await prisma.studentProfile.findUnique({
    where: { userId },
    include: { user: { select: { email: true } }, culturalGroup: true }
  });

  if (!student) {
    throw new Error('Student profile not found while issuing the certificate.');
  }

  const contact = await contactSettings();
  const issuedAt = new Date();
  const buffer = await generateCertificateDocx({
    fullName: student.fullName,
    yearLevel: student.yearLevel,
    program: student.program,
    culturalGroup: student.culturalGroup ? student.culturalGroup.name : 'N/A',
    memberFrom,
    dateIssued: issuedAt,
    campus: student.campus || FALLBACK.campus,
    ...contact
  });

  const fileName = `Certificate-of-Membership-${student.fullName.replace(/[^a-z0-9]+/gi, '-')}.docx`;
  const fileKey = `certificate_${crypto.randomUUID()}.docx`;
  await saveFile(fileKey, buffer, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');

  const record = await prisma.generatedCertificate.upsert({
    where: { userId },
    update: {
      fileKey,
      fileName,
      memberFrom: new Date(memberFrom),
      issuedAt
    },
    create: {
      userId,
      fileKey,
      fileName,
      memberFrom: new Date(memberFrom),
      issuedAt
    }
  });

  return record;
}

module.exports = { issueCertificate };
