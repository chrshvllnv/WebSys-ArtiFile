const crypto = require('crypto');
const prisma = require('../config/prisma');
const { saveFile } = require('./file-store');
const { generatePerformerProfilePdf, normalizeProfile } = require('./document-pdf');
const { generatePerformerProfileDocx } = require('./document-docx');
const { AppError } = require('../middleware/error');

function fileSlug(name) {
  return String(name || 'performer').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '') || 'performer';
}

async function loadStudentContext(userId) {
  const student = await prisma.studentProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { email: true } },
      culturalGroup: true
    }
  });

  if (!student) {
    throw new AppError('Student profile not found while preparing the performer profile.', 404);
  }

  return {
    student,
    context: {
      fullName: student.fullName,
      email: student.user ? student.user.email : '',
      phone: student.phone,
      srCode: student.srCode,
      program: student.program,
      campus: student.campus,
      culturalGroup: student.culturalGroup ? student.culturalGroup.name : ''
    }
  };
}

async function generateProfileBuffers(userId, raw) {
  const { student, context } = await loadStudentContext(userId);
  const data = normalizeProfile(raw || {}, context);
  const pdf = await generatePerformerProfilePdf(data);
  const docx = generatePerformerProfileDocx(data);
  return {
    student,
    data,
    pdf,
    docx,
    baseName: `Performers-Profile-${fileSlug(student.fullName)}`
  };
}

// Saves the information entered in the Post-Audition tab and records the
// official two-page PDF as the student's submitted Performer's Profile.
async function saveGeneratedProfile(userId, raw) {
  const generated = await generateProfileBuffers(userId, raw || {});
  const fileName = `${generated.baseName}.pdf`;
  const fileKey = `profile_${crypto.randomUUID()}.pdf`;
  await saveFile(fileKey, generated.pdf, 'application/pdf');

  const requirement = await prisma.requirement.findUnique({ where: { key: 'performer_profile' } });
  const application = await prisma.application.findUnique({ where: { userId } });

  const record = await prisma.$transaction(async (tx) => {
    const profile = await tx.performerProfile.upsert({
      where: { userId },
      update: { data: generated.data, fileKey, fileName, generatedAt: new Date() },
      create: { userId, data: generated.data, fileKey, fileName }
    });

    if (requirement && application) {
      let document = await tx.document.findUnique({
        where: {
          applicationId_requirementId: {
            applicationId: application.id,
            requirementId: requirement.id
          }
        }
      });

      if (!document) {
        document = await tx.document.create({
          data: {
            applicationId: application.id,
            requirementId: requirement.id,
            status: 'SUBMITTED'
          }
        });
      }

      const lastVersion = await tx.documentSubmissionHistory.aggregate({
        where: { documentId: document.id },
        _max: { version: true }
      });
      const version = (lastVersion._max.version || 0) + 1;

      await tx.document.update({
        where: { id: document.id },
        data: {
          status: 'SUBMITTED',
          feedback: null,
          reviewedById: null,
          reviewedAt: null,
          currentFileKey: fileKey,
          currentFileName: fileName,
          currentMimeType: 'application/pdf',
          currentFileSize: generated.pdf.length,
          submittedAt: new Date()
        }
      });

      await tx.documentSubmissionHistory.create({
        data: {
          documentId: document.id,
          version,
          action: version > 1 ? 'REPLACE' : 'UPLOAD',
          fileKey,
          fileName,
          mimeType: 'application/pdf',
          fileSize: generated.pdf.length,
          uploadedById: userId
        }
      });
    }

    return profile;
  });

  return { record, data: generated.data, fileName, fileKey };
}

// Rebuilds the official PDF/DOCX from the already-saved profile data. Used by
// the admin when an older record needs the corrected official layout.
async function rebuildProfileFile(userId, actorId) {
  const existing = await prisma.performerProfile.findUnique({ where: { userId } });
  if (!existing) {
    throw new AppError('The student has not saved a Performer’s Profile yet.', 404);
  }

  const generated = await generateProfileBuffers(userId, existing.data);
  const fileName = `${generated.baseName}.pdf`;
  const fileKey = `profile_${crypto.randomUUID()}.pdf`;
  await saveFile(fileKey, generated.pdf, 'application/pdf');

  const requirement = await prisma.requirement.findUnique({ where: { key: 'performer_profile' } });
  const application = await prisma.application.findUnique({ where: { userId } });

  const record = await prisma.$transaction(async (tx) => {
    const profile = await tx.performerProfile.update({
      where: { userId },
      data: { data: generated.data, fileKey, fileName, generatedAt: new Date() }
    });

    if (requirement && application) {
      let document = await tx.document.findUnique({
        where: {
          applicationId_requirementId: {
            applicationId: application.id,
            requirementId: requirement.id
          }
        }
      });

      if (!document) {
        document = await tx.document.create({
          data: {
            applicationId: application.id,
            requirementId: requirement.id,
            status: 'SUBMITTED'
          }
        });
      }

      const lastVersion = await tx.documentSubmissionHistory.aggregate({
        where: { documentId: document.id },
        _max: { version: true }
      });
      const version = (lastVersion._max.version || 0) + 1;

      await tx.document.update({
        where: { id: document.id },
        data: {
          currentFileKey: fileKey,
          currentFileName: fileName,
          currentMimeType: 'application/pdf',
          currentFileSize: generated.pdf.length
        }
      });

      await tx.documentSubmissionHistory.create({
        data: {
          documentId: document.id,
          version,
          action: 'REPLACE',
          fileKey,
          fileName,
          mimeType: 'application/pdf',
          fileSize: generated.pdf.length,
          uploadedById: actorId || userId
        }
      });
    }

    return profile;
  });

  return { record, data: generated.data, fileName, fileKey };
}

async function profileFile(userId, format = 'pdf') {
  const existing = await prisma.performerProfile.findUnique({ where: { userId } });
  if (!existing) {
    throw new AppError('The Performer’s Profile has not been generated yet.', 404);
  }

  const generated = await generateProfileBuffers(userId, existing.data);
  if (format === 'docx') {
    return {
      buffer: generated.docx,
      fileName: `${generated.baseName}.docx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    };
  }
  return {
    buffer: generated.pdf,
    fileName: `${generated.baseName}.pdf`,
    mimeType: 'application/pdf'
  };
}

module.exports = {
  saveGeneratedProfile,
  rebuildProfileFile,
  profileFile,
  generateProfileBuffers,
  normalizeProfile
};
