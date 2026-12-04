const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const env = require('../src/config/env');

const prisma = new PrismaClient();

// The login page advertises these demo credentials. Sample data is opt-in so
// production deployments only contain real accounts. Set
// SEED_SAMPLE_DATA=true in local development to create the sample student, and
// RESET_DEMO_PASSWORDS=true once to restore the published passwords after they
// were changed.
const DEMO_ADMIN_PASSWORD = 'ChangeThisStrongPassword123!';
const DEMO_STUDENT_EMAIL = 'sample.student@g.batstate-u.edu.ph';
const DEMO_STUDENT_PASSWORD = 'SamplePass123!';
const demoMode = process.env.SEED_SAMPLE_DATA === 'true';
const resetDemoPasswords = process.env.RESET_DEMO_PASSWORDS === 'true';

const CULTURAL_GROUPS = [
  {
    name: 'BatStateU Ad Libitum Chorus',
    description: 'The university chorus of the Office of Culture and Arts.',
    logoUrl: '/assets/images/ad-libitum.png'
  },
  {
    name: 'BatStateU-TNEU Indak Yaman Dance Varsity',
    description: 'The university dance varsity representing BatStateU TNEU.',
    logoUrl: '/assets/images/indak-yaman.png',
    aliases: ['Indak Yaman Dance Varsity']
  },
  {
    name: 'BatStateU Dulaang Batangan',
    description: 'The student theater group of the Office of Culture and Arts.',
    logoUrl: '/assets/images/dulaang-batangan.png',
    aliases: ['BatState-U Dulaang Batangan', 'BatStateU-TNEU Dulaang Batangan']
  },
  {
    name: 'BatStateU-TNEU Band',
    description: 'The university band of BatStateU TNEU.',
    logoUrl: '/assets/images/band.png'
  },
  {
    name: 'Diwayanis Dance Theater',
    description: 'A dance theater group under the Office of Culture and Arts.',
    logoUrl: '/assets/images/diwayanis.png',
    aliases: ['DIWAYANIS DANCE THEATER']
  },
  {
    name: 'BatStateU-TNEU Rondalla',
    description: 'The university rondalla group of BatStateU TNEU.',
    logoUrl: '/assets/images/rondalla.png',
    aliases: ['BATSTATEU RONDALLA', 'BatStateU Rondalla']
  },
  {
    name: 'Sikha BatStateU-TNEU',
    description: 'A cultural group of BatStateU TNEU.',
    logoUrl: '/assets/images/sikha.png'
  }
];

const REQUIREMENTS = [
  {
    key: 'waiver',
    title: "Waiver / Parent's Consent Form",
    description: 'Signed waiver or parent/guardian consent form.',
    category: 'PRE_AUDITION',
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
    allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png'],
    maxFileSizeMb: 5,
    sortOrder: 1
  },
  {
    key: 'parent_id',
    title: "Photocopy of Parent's ID with Three Specimen Signatures",
    description: 'Clear photocopy of a valid parent/guardian ID with three specimen signatures.',
    category: 'PRE_AUDITION',
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
    allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png'],
    maxFileSizeMb: 5,
    sortOrder: 2
  },
  {
    key: 'performer_profile',
    title: "Performer's Profile",
    description: "Completed performer's profile form. Unlocked only when application status is ACCEPTED.",
    category: 'POST_AUDITION',
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
    allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png'],
    maxFileSizeMb: 5,
    sortOrder: 1
  }
];

const FORMS = [
  ['audition_criteria', 'Audition Criteria for the Selection of Culture and Arts Performers', '1. Audition Criteria for the Selection of Culture and Arts Performers.doc'],
  ['pathfit_exemption', 'PathFIT Exemption Form', '2. PathFIT Exemption Form.docx'],
  ['pathfit_certification', 'Certification for Expanded PathFIT Course Exemption', '3. Certification for Expanded PathFIT Course Exemption.docx'],
  ['stipend_application', 'Application for Stipend Form', '4. Application for Stipend Form.docx'],
  ['property_borrowing', 'Culture and Arts Property Borrowing Form', '5. Culture and Arts Property Borrowing Form.doc'],
  ['presentation_request', 'Request for Culture and Arts Presentation, Intermission', '6. Request for Culture and Arts Presentation, Intermission.doc'],
  ['trainer_evaluation', 'Trainer Evaluation Form', '7. Trainer Evaluation Form.doc'],
  ['audience_evaluation', 'Audience Evaluation', '8. Audience Evaluation.doc'],
  ['performer_profile_form', "Performer's Profile Form", "9. Performer's Profile Form.doc"],
  ['parent_guardian_waiver', "Parent's Guardian's Consent Form (Waiver)", "10. PARENT'S GUARDIAN'S CONSENT FORM (WAIVER).docx"]
];

const MANUAL_FILE = 'CULTURE-AND-ARTS-MANUAL.pdf';
const CERTIFICATE_TEMPLATE = 'Certificate of Membership.doc';

async function main() {
  console.log('Seeding ArtiFile database...');

  const adminPassword = env.seedAdminPassword || (demoMode ? DEMO_ADMIN_PASSWORD : '');
  const resetAdminPassword = process.env.RESET_ADMIN_PASSWORD === 'true' || resetDemoPasswords;

  let admin = await prisma.user.findUnique({
    where: { email: env.seedAdminEmail }
  });

  if (admin) {
    // A one-time reset flag lets an administrator recover access without
    // exposing the database connection string. Normal re-seeding never
    // overwrites a password that was changed with set-admin-password.
    if (resetAdminPassword && adminPassword) {
      admin = await prisma.user.update({
        where: { id: admin.id },
        data: {
          passwordHash: await bcrypt.hash(adminPassword, 12),
          role: 'ADMIN',
          isActive: true
        }
      });
      console.log(`Admin password reset: ${admin.email}`);
    } else {
      admin = await prisma.user.update({
        where: { id: admin.id },
        data: { role: 'ADMIN', isActive: true }
      });
      console.log(`Admin already exists: ${admin.email} (password unchanged)`);
    }
  } else {
    if (!adminPassword) {
      throw new Error('SEED_ADMIN_PASSWORD is required to create the initial admin account.');
    }
    admin = await prisma.user.create({
      data: {
        email: env.seedAdminEmail,
        passwordHash: await bcrypt.hash(adminPassword, 12),
        role: 'ADMIN',
        isActive: true
      }
    });
    console.log(`Admin created: ${admin.email}`);
  }

  for (const group of CULTURAL_GROUPS) {
    let existing = await prisma.culturalGroup.findUnique({ where: { name: group.name } });
    const aliases = group.aliases || [];
    let legacyGroups = aliases.length
      ? await prisma.culturalGroup.findMany({ where: { name: { in: aliases } } })
      : [];
    legacyGroups.sort((a, b) => aliases.indexOf(a.name) - aliases.indexOf(b.name));

    if (!existing) {
      const legacy = legacyGroups.shift();
      if (legacy) {
        existing = await prisma.culturalGroup.update({
          where: { id: legacy.id },
          data: { name: group.name }
        });
      }
    }

    if (existing) {
      for (const duplicate of legacyGroups) {
        await prisma.$transaction([
          prisma.studentProfile.updateMany({
            where: { culturalGroupId: duplicate.id },
            data: { culturalGroupId: existing.id }
          }),
          prisma.culturalGroup.delete({ where: { id: duplicate.id } })
        ]);
      }
    }

    await prisma.culturalGroup.upsert({
      where: { name: group.name },
      update: {
        isActive: true,
        description: group.description,
        logoUrl: group.logoUrl
      },
      create: {
        name: group.name,
        isActive: true,
        description: group.description,
        logoUrl: group.logoUrl
      }
    });
  }
  console.log(`Cultural groups ready: ${CULTURAL_GROUPS.length}`);

  for (const reqItem of REQUIREMENTS) {
    await prisma.requirement.upsert({
      where: { key: reqItem.key },
      update: { ...reqItem },
      create: { ...reqItem }
    });
  }
  console.log(`Requirements ready: ${REQUIREMENTS.length}`);

  const settings = [
    ['gsuiteDomain', env.gsuiteDomain],
    ['allowedMimeTypes', 'application/pdf,image/jpeg,image/png'],
    ['allowedExtensions', 'pdf,jpg,jpeg,png'],
    ['maxFileSizeMb', '5'],
    ['systemName', 'ArtiFile'],
    ['contactEmail', 'cultureandarts.alangilan@g.batstate-u.edu.ph'],
    ['fbPage', 'https://www.facebook.com/OCABatStateUAlangilan'],
    ['telephone', '425-0139; 425-0143 loc. 2016'],
    ['officeAddress', 'Office of Culture and Arts, Batangas State University TNEU, Alangilan Campus']
  ];
  for (const [key, value] of settings) {
    await prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value }
    });
  }

  const manualData = {
    kind: 'MANUAL',
    title: 'Culture and Arts Manual',
    description: 'Culture and Arts Manual of the Office of Culture and Arts.',
    fileName: MANUAL_FILE,
    externalUrl: encodeURI(`/assets/forms/${MANUAL_FILE}`),
    sortOrder: 1,
    isActive: true
  };
  await prisma.resource.upsert({
    where: { key: 'oca_manual' },
    update: manualData,
    create: { key: 'oca_manual', ...manualData }
  });

  const certificateData = {
    kind: 'CERTIFICATE',
    title: 'Certificate of Membership',
    description: 'Issued automatically after the audition and admin approval. The blank office template is also available here.',
    fileName: CERTIFICATE_TEMPLATE,
    externalUrl: encodeURI(`/assets/forms/${CERTIFICATE_TEMPLATE}`),
    sortOrder: 1,
    isActive: true
  };
  await prisma.resource.upsert({
    where: { key: 'certificate_of_membership' },
    update: certificateData,
    create: { key: 'certificate_of_membership', ...certificateData }
  });

  let order = 1;
  for (const [key, title, fileName] of FORMS) {
    const data = {
      kind: 'FORM',
      title,
      fileName,
      externalUrl: encodeURI(`/assets/forms/${fileName}`),
      sortOrder: order,
      isActive: true
    };
    await prisma.resource.upsert({
      where: { key },
      update: data,
      create: { key, ...data }
    });
    order += 1;
  }
  console.log(`Resources ready: ${FORMS.length + 2}`);

  const now = new Date();
  const eventSeed = [
    {
      title: 'Pre-Audition Requirements Submission',
      description: 'Deadline for submission of waiver and parent ID requirements.',
      location: 'OCA Office, Alangilan Campus',
      startAt: new Date(now.getFullYear(), now.getMonth(), 15, 8, 0, 0)
    },
    {
      title: 'Culture and Arts Audition',
      description: 'Annual audition for student performers.',
      location: 'University Auditorium',
      startAt: new Date(now.getFullYear(), now.getMonth(), 25, 9, 0, 0)
    }
  ];
  for (const eventItem of eventSeed) {
    const existing = await prisma.event.findFirst({ where: { title: eventItem.title } });
    if (!existing) {
      await prisma.event.create({
        data: {
          title: eventItem.title,
          description: eventItem.description,
          location: eventItem.location,
          startAt: eventItem.startAt,
          createdById: admin.id
        }
      });
    }
  }

  if (demoMode) {
    const sampleEmail = DEMO_STUDENT_EMAIL;
    const samplePassword = process.env.SEED_SAMPLE_PASSWORD || DEMO_STUDENT_PASSWORD;
    const sample = await prisma.user.upsert({
      where: { email: sampleEmail },
      update: resetDemoPasswords
        ? {
            passwordHash: await bcrypt.hash(samplePassword, 12),
            role: 'STUDENT',
            isActive: true
          }
        : { role: 'STUDENT', isActive: true },
      create: {
        email: sampleEmail,
        passwordHash: await bcrypt.hash(samplePassword, 12),
        role: 'STUDENT',
        isActive: true
      }
    });
    const group = await prisma.culturalGroup.findFirst({
      where: { name: 'BatStateU Ad Libitum Chorus' }
    });
    await prisma.studentProfile.upsert({
      where: { userId: sample.id },
      update: { fullName: 'John Monterey' },
      create: {
        userId: sample.id,
        fullName: 'John Monterey',
        phone: '09171234567',
        yearLevel: '2nd Year',
        program: 'BS Information Technology',
        campus: 'Alangilan Campus',
        academicYear: `${now.getFullYear()}-${now.getFullYear() + 1}`,
        culturalGroupId: group.id,
        srCode: '22-00001'
      }
    });
    await prisma.application.upsert({
      where: { userId: sample.id },
      update: {},
      create: { userId: sample.id, status: 'PENDING' }
    });
    console.log(`Sample student ready: ${sampleEmail} / ${samplePassword}`);
  }

  console.log('Seed complete.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
