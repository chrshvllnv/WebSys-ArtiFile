const crypto = require('crypto');
const prisma = require('../config/prisma');
const { saveFile } = require('./file-store');
const { generatePerformerProfilePdf, normalizeProfile } = require('./document-pdf');

// Saves the information logged in the Post-Audition tab, generates the clean
// one-page PDF using the uploaded form as the layout reference, and records
// it as the student's submitted Performer's Profile document.
async function saveGeneratedProfile(userId, raw) {
  const student = await prisma.studentProfile.findUnique({
    where: { userId },
    include: { user: { select: { email: true } }, culturalGroup: true }
  });

  if (!student) {
    throw new Error('Student profile not found while generating the performer profile.');
  }

  const studentContext = {
    fullName: student.fullName,
    email: student.user ? student.user.email : '',
    phone: student.phone,
    srCode: student.srCode,
    program: student.program,
    campus: student.campus,
    culturalGroup: student.culturalGroup ? student.culturalGroup.name : ''
  };

  const generated = await generatePerformerProfilePdf(raw, studentContext);
  const fileName = `Performers-Profile-${student.fullName.replace(/[^a-z0-9]+/gi, '-')}.pdf`;
  const fileKey = `profile_${crypto.randomUUID()}.pdf`;
  await saveFile(fileKey, generated.buffer, 'application/pdf');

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
          currentFileSize: generated.buffer.length,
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
          fileSize: generated.buffer.length,
          uploadedById: userId
        }
      });
    }

    return profile;
  });

  return { record, data: generated.data, fileName, fileKey };
}

module.exports = { saveGeneratedProfile, normalizeProfile };
