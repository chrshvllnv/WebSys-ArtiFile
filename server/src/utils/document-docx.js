const { renderDocx } = require('./docx-template');
const { dateText, normalizeProfile, NA } = require('./document-pdf');
const { parseProfileImage } = require('./profile-images');

function text(value) {
  if (value === undefined || value === null || value === NA) return '';
  return String(value);
}

function dateOrBlank(value) {
  const formatted = dateText(value);
  return formatted === NA ? '' : formatted;
}

function generateCertificateDocx({
  campus,
  address,
  telephone,
  email,
  dateIssued,
  studentName,
  yearLevel,
  program,
  culturalGroup,
  membershipStatement,
  trainerName,
  headName
}) {
  const values = {
    CAMPUS: text(campus),
    ADDRESS: text(address),
    TELEPHONE: text(telephone),
    EMAIL: text(email),
    DATE_ISSUED: text(dateIssued),
    STUDENT_NAME: text(studentName),
    YEAR_LEVEL: text(yearLevel),
    PROGRAM: text(program),
    CULTURAL_GROUP: text(culturalGroup),
    MEMBERSHIP_STATEMENT: text(membershipStatement),
    TRAINER_NAME: text(trainerName) || 'NAME',
    HEAD_NAME: text(headName) || 'NAME'
  };

  return renderDocx('certificate-of-membership.docx', values);
}

function generatePerformerProfileDocx(raw, student = {}) {
  const data = raw && Array.isArray(raw.performanceTypes) ? raw : normalizeProfile(raw, student);
  const selected = new Set(data.performanceTypes);
  const group = data.culturalGroup === NA ? '' : data.culturalGroup;

  const values = {
    CHECK_MUSIC: selected.has('Music'),
    CHECK_DANCE: selected.has('Dance'),
    CHECK_THEATER: selected.has('Theater'),
    CHECK_VISUAL_ARTS: selected.has('Visual Arts'),
    CHECK_LITERARY_ARTS: selected.has('Literary Arts'),

    TYPE_MUSIC_GROUP: selected.has('Music') ? group : '',
    TYPE_DANCE_GROUP: selected.has('Dance') ? group : '',
    TYPE_THEATER_GROUP: selected.has('Theater') ? group : '',
    TYPE_VISUAL_ARTS_GROUP: selected.has('Visual Arts') ? group : '',
    TYPE_LITERARY_ARTS_GROUP: selected.has('Literary Arts') ? group : '',

    NAME: data.name,
    ADDRESS: data.address,
    PRESENT_ADDRESS: data.presentAddress,
    DATE_OF_BIRTH: dateOrBlank(data.dateOfBirth),
    AGE: data.age,
    PLACE_OF_BIRTH: data.placeOfBirth,
    EMAIL: data.emailAddress,
    CONTACT_NUMBER: data.contactNumber,
    FATHERS_NAME: data.fathersName,
    MOTHERS_NAME: data.mothersName,
    GUARDIAN: data.guardian,
    GUARDIAN_CONTACT: data.guardianContactNumber,
    CAMPUS: data.campus,
    SR_CODE: data.srCode,
    COLLEGE: data.college,
    PROGRAM: data.program,
    NUMBER_OF_UNITS: data.numberOfUnits,

    CHECK_FIRST_SEM: data.firstSemester,
    CHECK_SECOND_SEM: data.secondSemester,
    CHECK_CERTIFIED: data.certified,

    SIGNATURE: data.signature === NA ? '' : data.signature,
    DATE_SIGNED: dateOrBlank(data.dateSigned)
  };

  data.participation.slice(0, 8).forEach((row, index) => {
    const number = index + 1;
    values[`PART_DATE_${number}`] = text(row.date);
    values[`PART_EVENT_${number}`] = text(row.event);
    values[`PART_LEVEL_${number}`] = text(row.level);
    values[`PART_RANK_${number}`] = text(row.rank);
  });

  data.affiliations.slice(0, 5).forEach((row, index) => {
    const number = index + 1;
    values[`AFF_POSITION_${number}`] = text(row.position);
    values[`AFF_ORGANIZATION_${number}`] = text(row.organization);
    values[`AFF_YEARS_${number}`] = text(row.years);
  });

  const images = [];
  const photo = parseProfileImage(data.idPhotoDataUrl, '2x2 ID picture');
  if (photo) {
    images.push({
      marker: '(Attach 2x2 picture here)',
      name: 'Performer ID picture',
      image: photo,
      maxWidth: 2 * 914400,
      maxHeight: 2 * 914400
    });
  }

  const signature = parseProfileImage(data.signatureImageDataUrl, 'Signature image');
  if (signature) {
    images.push({
      marker: '{{SIGNATURE}}',
      name: 'Performer signature',
      image: signature,
      printedName: data.signature === NA ? '' : data.signature,
      maxWidth: 1.42 * 914400,
      maxHeight: 0.29 * 914400
    });
  }

  return renderDocx('performers-profile.docx', values, images);
}

module.exports = { generateCertificateDocx, generatePerformerProfileDocx };
