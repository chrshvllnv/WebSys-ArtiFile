const crypto = require('crypto');
const prisma = require('../config/prisma');
const { saveFile, readFileRecord } = require('./file-store');
const { generateCertificateDocx } = require('./document-docx');
const { generateCertificatePdf, dateText } = require('./document-pdf');
const { AppError } = require('../middleware/error');

const FALLBACK = {
  campus: 'Alangilan Campus',
  address: 'Batangas State University TNEU, Alangilan Campus',
  telephone: '425-0139; 425-0143 loc. 2016',
  email: 'cultureandarts.alangilan@g.batstate-u.edu.ph'
};

async function contactSettings() {
  const settings = await prisma.setting.findMany({
    where: {
      key: {
        in: ['contactEmail', 'telephone', 'officeAddress', 'trainerName', 'headName']
      }
    }
  });
  const values = {};
  settings.forEach((item) => { values[item.key] = item.value; });
  return {
    address: values.officeAddress || FALLBACK.address,
    telephone: values.telephone || FALLBACK.telephone,
    email: values.contactEmail || FALLBACK.email,
    trainerName: values.trainerName || '',
    headName: values.headName || ''
  };
}

function fileSlug(name) {
  return String(name || 'member').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '') || 'member';
}

// The only valid source for the membership start date is the timestamp of the
// actual ACCEPTED decision. Submission, upload, review and generation dates are
// deliberately never used as a fallback.
function approvalDateOf(application) {
  if (!application || application.status !== 'ACCEPTED') {
    throw new AppError(
      'The Certificate of Membership can only be generated for an application that has been ACCEPTED.',
      409
    );
  }
  if (!application.decidedAt) {
    throw new AppError(
      'This application is marked ACCEPTED but its approval date is missing. Update the application status to ACCEPTED again so the official approval date is recorded, then generate the certificate.',
      422
    );
  }
  const decidedAt = new Date(application.decidedAt);
  if (Number.isNaN(decidedAt.getTime())) {
    throw new AppError(
      'The recorded application approval date is invalid. Update the application status to ACCEPTED again to record a valid approval date.',
      422
    );
  }
  return decidedAt;
}

async function loadCertificateContext(userId, { allowIssued = false } = {}) {
  const [student, application, record] = await Promise.all([
    prisma.studentProfile.findUnique({
      where: { userId },
      include: {
        user: { select: { email: true } },
        culturalGroup: true
      }
    }),
    prisma.application.findUnique({ where: { userId } }),
    prisma.generatedCertificate.findUnique({ where: { userId } })
  ]);

  if (!student) {
    throw new AppError('Student profile not found while preparing the certificate.', 404);
  }
  if (!application) {
    throw new AppError('Application record not found while preparing the certificate.', 404);
  }

  let approvalDate;
  if (application.status === 'ACCEPTED') {
    approvalDate = approvalDateOf(application);
  } else if (allowIssued && record) {
    // A certificate that was already issued remains downloadable even if the
    // application status is changed later. Its recorded membership start date
    // is used so re-downloads never shift the date.
    approvalDate = new Date(record.memberFrom);
    if (Number.isNaN(approvalDate.getTime())) {
      throw new AppError('The issued certificate has an invalid membership start date.', 422);
    }
  } else {
    throw new AppError(
      'The Certificate of Membership can only be generated for an application that has been ACCEPTED.',
      409
    );
  }

  const contact = await contactSettings();
  const membershipStatement = `He/She has been an active member from ${dateText(approvalDate)} to Present.`;

  return {
    student,
    application,
    approvalDate,
    data: {
      campus: student.campus || FALLBACK.campus,
      address: contact.address,
      telephone: contact.telephone,
      email: contact.email,
      dateIssued: dateText(approvalDate),
      studentName: student.fullName,
      yearLevel: student.yearLevel,
      program: student.program,
      culturalGroup: student.culturalGroup ? student.culturalGroup.name : '',
      membershipStatement,
      trainerName: contact.trainerName,
      headName: contact.headName,
      approvalDate
    }
  };
}

async function generateCertificateBuffers(userId, options = {}) {
  const context = await loadCertificateContext(userId, options);
  const docx = generateCertificateDocx(context.data);
  const pdf = await generateCertificatePdf(context.data);
  return { ...context, docx, pdf };
}

// Called when the admin approves an application after the audition.
async function issueCertificate(userId) {
  const generated = await generateCertificateBuffers(userId);
  const baseName = `Certificate-of-Membership-${fileSlug(generated.student.fullName)}`;
  const fileName = `${baseName}.pdf`;
  const fileKey = `certificate_${crypto.randomUUID()}.pdf`;
  const issuedAt = new Date();

  await saveFile(fileKey, generated.pdf, 'application/pdf');

  const record = await prisma.generatedCertificate.upsert({
    where: { userId },
    update: {
      fileKey,
      fileName,
      memberFrom: generated.approvalDate,
      issuedAt
    },
    create: {
      userId,
      fileKey,
      fileName,
      memberFrom: generated.approvalDate,
      issuedAt
    }
  });

  return { record, data: generated.data };
}

async function certificateFile(userId, format = 'pdf') {
  const generated = await generateCertificateBuffers(userId, { allowIssued: true });
  const baseName = `Certificate-of-Membership-${fileSlug(generated.student.fullName)}`;
  if (format === 'docx') {
    return {
      buffer: generated.docx,
      fileName: `${baseName}.docx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    };
  }
  return {
    buffer: generated.pdf,
    fileName: `${baseName}.pdf`,
    mimeType: 'application/pdf'
  };
}

async function storedCertificateFile(userId, format) {
  const record = await prisma.generatedCertificate.findUnique({ where: { userId } });
  if (record) {
    const stored = await readFileRecord(record.fileKey);
    const storedFormat = String(record.fileName || '').toLowerCase().endsWith('.docx') ? 'docx' : 'pdf';
    if (stored && storedFormat === format) {
      return {
        buffer: stored.data,
        fileName: record.fileName,
        mimeType: stored.mimeType || (format === 'docx'
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : 'application/pdf')
      };
    }
  }
  return certificateFile(userId, format);
}

module.exports = {
  FALLBACK,
  approvalDateOf,
  loadCertificateContext,
  generateCertificateBuffers,
  issueCertificate,
  certificateFile,
  storedCertificateFile,
  fileSlug
};
