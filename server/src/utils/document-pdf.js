const PDFDocument = require('pdfkit');

const NA = 'N/A';

// Only presentation is changed here: whitespace, punctuation, capitalization
// and grammar. No value is inferred, derived, or added.
function clean(value) {
  if (value === undefined || value === null) return NA;
  if (Array.isArray(value)) {
    const values = value.map((item) => clean(item)).filter((item) => item !== NA);
    return values.length ? values.join(', ') : NA;
  }
  const text = String(value)
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/([,;])(?=\S)/g, '$1 ')
    .trim();
  if (!text || /^(n\/?a|none|not applicable)$/i.test(text)) return NA;
  return text;
}

function titleCase(value) {
  const text = clean(value);
  if (text === NA) return NA;
  // Preserve deliberately mixed capitalization (e.g. "De La Cruz"), but fix
  // values typed entirely in upper or lower case.
  const isUniform = text === text.toUpperCase() || text === text.toLowerCase();
  if (!isUniform) return text;
  return text
    .toLowerCase()
    .replace(/(^|[\s'-])([a-z])/g, (match, leading, letter) => leading + letter.toUpperCase());
}

function sentenceCase(value) {
  const text = clean(value);
  if (text === NA) return NA;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function dateText(value) {
  const text = clean(value);
  if (text === NA) return NA;
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return text;
  return parsed.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
}

const PERFORMANCE_TYPES = ['Music', 'Dance', 'Theater', 'Visual Arts', 'Literary Arts'];

// Explicit, fixed field order — the same order used by the uploaded
// "9. Performer's Profile Form.doc" template (first page only).
function normalizeProfile(raw = {}, student = {}) {
  const selected = Array.isArray(raw.performanceTypes)
    ? raw.performanceTypes
    : typeof raw.performanceType === 'string'
      ? raw.performanceType.split(/[,;|]/)
      : [];
  const performanceTypes = PERFORMANCE_TYPES.filter((type) =>
    selected.some((item) => String(item).trim().toLowerCase() === type.toLowerCase())
  );

  return {
    performanceTypes,
    culturalGroup: titleCase(raw.culturalGroup || student.culturalGroup),
    name: titleCase(raw.name || student.fullName),
    address: sentenceCase(raw.address),
    presentAddress: sentenceCase(raw.presentAddress),
    dateOfBirth: clean(raw.dateOfBirth),
    age: clean(raw.age),
    placeOfBirth: titleCase(raw.placeOfBirth),
    emailAddress: clean(raw.emailAddress || raw.email || student.email),
    contactNumber: clean(raw.contactNumber || raw.phone || student.phone),
    fathersName: titleCase(raw.fathersName || raw.fatherName),
    mothersName: titleCase(raw.mothersName || raw.motherName),
    guardian: titleCase(raw.guardian),
    guardianContactNumber: clean(raw.guardianContactNumber),
    campus: titleCase(raw.campus || student.campus),
    srCode: clean(raw.srCode || student.srCode),
    college: titleCase(raw.college),
    program: titleCase(raw.program || student.program),
    numberOfUnits: clean(raw.numberOfUnits),
    firstSemester: Boolean(raw.firstSemester),
    secondSemester: Boolean(raw.secondSemester),
    participation: normalizeRows(raw.participation, ['date', 'event', 'level', 'rank']),
    affiliations: normalizeRows(raw.affiliations, ['position', 'organization', 'years']),
    certified: Boolean(raw.certified),
    signature: titleCase(raw.signature || raw.name || student.fullName),
    dateSigned: clean(raw.dateSigned)
  };
}

function normalizeRows(rows, keys) {
  const source = Array.isArray(rows) ? rows : [];
  return Array.from({ length: 4 }, (_, index) => {
    const row = source[index] || {};
    return keys.reduce((result, key) => {
      result[key] = clean(row[key]);
      return result;
    }, {});
  });
}

function collectPdf(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

function line(doc, x1, y, x2, options = {}) {
  doc
    .save()
    .lineWidth(options.width || 0.6)
    .opacity(options.opacity || 1)
    .moveTo(x1, y)
    .lineTo(x2, y)
    .stroke()
    .restore();
}

function labelValue(doc, label, value, x, y, labelWidth, right) {
  doc.font('Times-Bold').fontSize(9).fillColor('#333333').text(label, x, y, { continued: false });
  const lineStart = x + labelWidth;
  line(doc, lineStart, y + 12, right, { opacity: 0.55 });
  doc.font('Times-Roman').fontSize(9.5).fillColor('#111111').text(value, lineStart + 4, y + 1, {
    width: right - lineStart - 8,
    height: 11,
    ellipsis: true
  });
}

function sectionHeading(doc, label, title, y) {
  doc.font('Times-Bold').fontSize(10.5).fillColor('#5E1420').text(`${label}. ${title}`, 40, y);
  line(doc, 40, y + 15, 556, { width: 0.8, opacity: 0.8 });
  return y + 21;
}

function table(doc, columns, rows, y, rowHeight = 15) {
  const left = 40;
  let x = left;
  const headerHeight = rowHeight;

  doc.rect(left, y, columns.reduce((sum, col) => sum + col.width, 0), headerHeight + rows.length * rowHeight)
    .lineWidth(0.6)
    .strokeColor('#999999')
    .stroke();

  columns.forEach((column, columnIndex) => {
    doc.font('Times-Bold').fontSize(8.5).fillColor('#333333').text(column.label, x + 4, y + 4, {
      width: column.width - 8,
      align: 'center'
    });
    if (columnIndex > 0) line(doc, x, y, x, y + headerHeight + rows.length * rowHeight, { opacity: 0.5 });
    x += column.width;
  });
  line(doc, left, y + headerHeight, 556, { opacity: 0.6 });

  rows.forEach((row, rowIndex) => {
    const rowY = y + headerHeight + rowIndex * rowHeight;
    if (rowIndex > 0) line(doc, left, rowY, 556, { opacity: 0.35 });
    let cellX = left;
    columns.forEach((column) => {
      doc.font('Times-Roman').fontSize(8.5).fillColor('#111111').text(row[column.key] || NA, cellX + 4, rowY + 4, {
        width: column.width - 8,
        align: 'center',
        height: rowHeight - 4,
        ellipsis: true
      });
      cellX += column.width;
    });
  });

  return y + headerHeight + rows.length * rowHeight;
}

async function generatePerformerProfilePdf(raw, student = {}) {
  const data = normalizeProfile(raw, student);
  const doc = new PDFDocument({ size: 'LETTER', margin: 40, info: { Title: "Performer's Profile" } });

  doc.font('Times-Roman').fontSize(8).fillColor('#555555');
  doc.text('Reference No.: BatStateU-FO-OCA-03', 40, 32, { continued: false });
  doc.text('Effectivity Date: N/A, 2023', 220, 32);
  doc.text('Revision No.: 01', 470, 32);

  doc.font('Times-Bold').fontSize(15).fillColor('#461016').text("PERFORMER'S PROFILE FORM", 40, 52, {
    width: 516,
    align: 'center'
  });

  let y = 78;
  doc.font('Times-Roman').fontSize(9).fillColor('#222222');
  doc.text('Type of Performance: (Kindly check and include the name of Cultural Group you are interested in joining.)', 40, y);
  y += 16;

  const boxWidth = 100;
  PERFORMANCE_TYPES.forEach((type, index) => {
    const x = 42 + index * boxWidth;
    const checked = data.performanceTypes.includes(type);
    doc.rect(x, y, 9, 9).lineWidth(0.7).strokeColor('#555555').stroke();
    if (checked) doc.font('Times-Bold').fontSize(9).fillColor('#111111').text('X', x + 1.5, y - 1);
    doc.font('Times-Roman').fontSize(8.8).fillColor('#222222').text(type, x + 13, y + 1);
  });
  y += 16;
  labelValue(doc, 'Cultural Group:', data.culturalGroup, 42, y, 92, 556);
  y += 17;
  doc.font('Times-Italic').fontSize(8).fillColor('#555555').text(
    '(Please fill out the form and submit to the respective trainer. Put N/A if not applicable.)', 40, y
  );
  y += 18;

  y = sectionHeading(doc, 'I', 'PERSONAL INFORMATION', y);
  const personal = [
    ['Name:', data.name],
    ['Address:', data.address],
    ['Present Address:', data.presentAddress],
    ['Date of Birth:', data.dateOfBirth],
    ['Age:', data.age],
    ['Place of Birth:', data.placeOfBirth],
    ['Email Address:', data.emailAddress],
    ['Contact Number:', data.contactNumber],
    ["Father's Name:", data.fathersName],
    ["Mother's Name:", data.mothersName],
    ['Guardian (if not living with Parents):', data.guardian],
    ['Contact Number (Parent/Guardian):', data.guardianContactNumber]
  ];
  for (const [label, value] of personal) {
    labelValue(doc, label, value, 42, y, label.length > 30 ? 195 : 130, 556);
    y += 14;
  }
  y += 4;

  y = sectionHeading(doc, 'II', 'EDUCATIONAL INFORMATION', y);
  const education = [
    ['Campus:', data.campus],
    ['SR Code:', data.srCode],
    ['College:', data.college],
    ['Program:', data.program],
    ['Number of Units:', data.numberOfUnits]
  ];
  for (const [label, value] of education) {
    labelValue(doc, label, value, 42, y, 130, 556);
    y += 14;
  }
  ['First Semester', 'Second Semester'].forEach((label, index) => {
    const x = 42 + index * 150;
    const checked = index === 0 ? data.firstSemester : data.secondSemester;
    doc.rect(x, y + 1, 9, 9).lineWidth(0.7).strokeColor('#555555').stroke();
    if (checked) doc.font('Times-Bold').fontSize(9).fillColor('#111111').text('X', x + 1.5, y);
    doc.font('Times-Roman').fontSize(8.8).fillColor('#222222').text(label, x + 13, y + 2);
  });
  y += 18;

  y = sectionHeading(doc, 'III', 'PARTICIPATION IN THE FIELD OF INTEREST / ACHIEVEMENTS', y);
  y = table(doc, [
    { label: 'Date', key: 'date', width: 90 },
    { label: 'Event', key: 'event', width: 200 },
    { label: 'Level', key: 'level', width: 146 },
    { label: 'Rank (Place)', key: 'rank', width: 80 }
  ], data.participation, y, 14) + 8;

  y = sectionHeading(doc, 'IV', 'AFFILIATION TO ORGANIZATIONS', y);
  y = table(doc, [
    { label: 'Position', key: 'position', width: 130 },
    { label: 'Name of Organization', key: 'organization', width: 270 },
    { label: 'Inclusive Years', key: 'years', width: 116 }
  ], data.affiliations, y, 14) + 10;

  doc.rect(40, y, 9, 9).lineWidth(0.7).strokeColor('#555555').stroke();
  if (data.certified) doc.font('Times-Bold').fontSize(9).fillColor('#111111').text('X', 41.5, y - 1);
  doc.font('Times-Roman').fontSize(8.2).fillColor('#222222').text(
    'I hereby certify that all information in this form is true and correct. Any misrepresentation of facts will render this invalid and immediately disqualifies my membership to the cultural group.',
    54, y + 1, { width: 502 }
  );
  y += 26;
  labelValue(doc, 'Signature over Printed Name of Performer/Member:', data.signature, 42, y, 205, 556);
  y += 17;
  labelValue(doc, 'Date:', data.dateSigned, 42, y, 40, 250);

  // Keep everything on the first page only, as requested. The privacy note is
  // placed immediately after the signature block instead of at the fixed
  // bottom of the sheet, which used to push content onto a second page.
  doc.font('Times-Roman').fontSize(7).fillColor('#666666').text(
    'Pursuant to Republic Act No. 10173, also known as the Data Privacy Act of 2012, the Batangas State University, the National Engineering University, recognizes its commitment to protect and respect the privacy of its customers and/or stakeholders.',
    40, y + 22, { width: 516, align: 'justify', height: 20, ellipsis: true }
  );
  doc.font('Times-Bold').fontSize(7).fillColor('#555555').text(
    'Required Attachments: Certified True Copy of Certificates and Recognitions, Parental Waiver',
    40, y + 44, { width: 516, height: 10, ellipsis: true }
  );

  return { buffer: await collectPdf(doc), data };
}

async function generateCertificatePdf({ fullName, yearLevel, culturalGroup, memberFrom, campus, address, telephone, email }) {
  const doc = new PDFDocument({
    size: 'LETTER',
    layout: 'landscape',
    margin: 45,
    info: { Title: 'Certificate of Membership' }
  });

  const left = 45;
  const right = 747;
  const center = 396;

  doc.rect(left, 35, right - left, 486).lineWidth(2).strokeColor('#5E1420').stroke();
  doc.rect(left + 7, 42, right - left - 14, 472).lineWidth(0.8).strokeColor('#5E1420').stroke();

  const header = (text, fontSize, font, y, gap = 14) => {
    doc.font(font).fontSize(fontSize).fillColor('#222222').text(text, left + 20, y, {
      width: right - left - 40,
      align: 'center'
    });
    return y + gap;
  };

  let y = 58;
  y = header('Republic of the Philippines', 11, 'Times-Roman', y, 13);
  y = header('BATANGAS STATE UNIVERSITY', 16, 'Times-Bold', y, 18);
  y = header('The National Engineering University', 11, 'Times-Roman', y, 14);
  y = header(clean(campus || 'Alangilan Campus'), 10, 'Times-Roman', y, 12);
  y = header(clean(address), 8.5, 'Times-Roman', y, 11);
  y = header(clean(telephone), 8.5, 'Times-Roman', y, 11);
  y = header(clean(email), 8.5, 'Times-Roman', y, 11);

  doc.font('Times-Bold').fontSize(19).fillColor('#5E1420').text('Office of Culture and Arts', left + 20, y + 2, {
    width: right - left - 40,
    align: 'center'
  });
  doc.font('Times-Bold').fontSize(24).fillColor('#461016').text('CERTIFICATE OF MEMBERSHIP', left + 20, y + 29, {
    width: right - left - 40,
    align: 'center'
  });

  y += 76;
  doc.font('Times-Roman').fontSize(13).fillColor('#222222').text('This is to certify that Mr./Ms.', left + 70, y, {
    width: right - left - 140,
    align: 'center'
  });
  doc.font('Times-Bold').fontSize(16).fillColor('#111111').text(titleCase(fullName), left + 70, y + 22, {
    width: right - left - 140,
    align: 'center'
  });
  doc.font('Times-Roman').fontSize(12).fillColor('#222222').text(
    `${clean(yearLevel)} — ${titleCase(culturalGroup)}`, left + 70, y + 45,
    { width: right - left - 140, align: 'center' }
  );
  doc.font('Times-Roman').fontSize(12).fillColor('#222222').text(
    'passed the series of audition for', left + 70, y + 64,
    { width: right - left - 140, align: 'center' }
  );
  doc.font('Times-Bold').fontSize(14).fillColor('#461016').text(titleCase(culturalGroup), left + 70, y + 85, {
    width: right - left - 140,
    align: 'center'
  });

  doc.font('Times-Roman').fontSize(12).fillColor('#222222').text(
    `He/She has been an active member from ${dateText(memberFrom)} to Present.`,
    left + 60, y + 120, { width: right - left - 120, align: 'center' }
  );

  line(doc, 540, 455, 700, { width: 0.9 });
  doc.font('Times-Roman').fontSize(11).fillColor('#222222').text('Head, Culture and Arts', 540, 461, {
    width: 160,
    align: 'center'
  });

  return collectPdf(doc);
}

module.exports = {
  NA,
  clean,
  titleCase,
  dateText,
  normalizeProfile,
  generatePerformerProfilePdf,
  generateCertificatePdf
};
