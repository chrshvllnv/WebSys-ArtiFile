const { openTemplate, sanitize, drawText, clearArea, drawX, drawRule } = require('./pdf-template');
const { parseProfileImage } = require('./profile-images');
const { AppError } = require('../middleware/error');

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

function formatParts(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

function dateText(value) {
  if (value === undefined || value === null || value === '') return NA;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [year, month, day] = value.trim().split('-').map(Number);
    return formatParts(year, month, day);
  }
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return clean(value);
  const parts = new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    timeZone: 'Asia/Manila'
  }).formatToParts(parsed);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return formatParts(Number(lookup.year), Number(lookup.month), Number(lookup.day));
}

const PERFORMANCE_TYPES = ['Music', 'Dance', 'Theater', 'Visual Arts', 'Literary Arts'];

// Explicit, fixed field order — the same order used by the uploaded
// "9. Performer's Profile Form.doc" template.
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
    participation: normalizeRows(raw.participation, ['date', 'event', 'level', 'rank'], 8),
    affiliations: normalizeRows(raw.affiliations, ['position', 'organization', 'years'], 5),
    certified: Boolean(raw.certified),
    signature: titleCase(raw.signature),
    dateSigned: clean(raw.dateSigned),
    idPhotoDataUrl: (parseProfileImage(raw.idPhotoDataUrl, '2x2 ID picture') || {}).dataUrl || '',
    signatureImageDataUrl: (parseProfileImage(raw.signatureImageDataUrl, 'Signature image') || {}).dataUrl || ''
  };
}

function normalizeRows(rows, keys, count) {
  const source = Array.isArray(rows) ? rows : [];
  return Array.from({ length: count }, (_, index) => {
    const row = source[index] || {};
    return keys.reduce((result, key) => {
      result[key] = clean(row[key]);
      return result;
    }, {});
  });
}

function hasRowValue(row) {
  return Object.values(row).some((value) => value && value !== NA);
}

function drawFormValue(page, fonts, value, options) {
  const text = value === undefined || value === null || value === '' ? NA : value;
  drawText(page, text, { size: 9.8, ...options }, fonts);
}

function wrapText(value, font, size, maxWidth) {
  const words = sanitize(value).split(' ').filter(Boolean);
  const lines = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
      continue;
    }

    if (line) {
      lines.push(line);
      line = '';
    }

    let remaining = word;
    while (font.widthOfTextAtSize(remaining, size) > maxWidth) {
      let splitAt = 1;
      while (
        splitAt < remaining.length &&
        font.widthOfTextAtSize(remaining.slice(0, splitAt + 1), size) <= maxWidth
      ) {
        splitAt += 1;
      }
      lines.push(remaining.slice(0, splitAt));
      remaining = remaining.slice(splitAt);
    }
    line = remaining;
  }

  if (line) lines.push(line);
  return lines;
}

function drawCellText(page, fonts, value, options) {
  const text = sanitize(value);
  if (!text) return;

  const font = options.bold ? fonts.bold : fonts.regular;
  const preferredSize = options.size || 9.4;
  const minSize = options.minSize || 5.8;
  let size = preferredSize;
  let lines;

  while (size >= minSize) {
    lines = wrapText(text, font, size, options.maxWidth);
    const textHeight = size * 1.15 + (lines.length - 1) * size * 1.05;
    if (textHeight <= options.height - 1) break;
    size = Math.round((size - 0.25) * 100) / 100;
  }

  if (!lines || size < minSize) {
    throw new AppError(
      `${options.label || 'A profile answer'} is too long to fit in the official form. Please shorten it before submitting.`,
      422
    );
  }

  const lineHeight = size * 1.05;
  const textHeight = size * 1.15 + (lines.length - 1) * size * 1.05;
  const firstBaseline = options.top + (options.height - textHeight) / 2 + size * 0.9;

  lines.forEach((line, index) => {
    drawText(page, line, {
      x: options.x,
      top: firstBaseline + index * lineHeight,
      size,
      maxWidth: options.maxWidth,
      align: options.align
    }, fonts);
  });
}

async function drawProfileImage(document, page, imageDataUrl, box, label) {
  const image = parseProfileImage(imageDataUrl, label);
  if (!image) return false;

  const embedded = image.mimeType === 'image/png'
    ? await document.embedPng(image.buffer)
    : await document.embedJpg(image.buffer);
  const scale = Math.min(box.width / embedded.width, box.height / embedded.height);
  const width = embedded.width * scale;
  const height = embedded.height * scale;
  const top = box.top + (box.height - height) / 2;

  page.drawImage(embedded, {
    x: box.x + (box.width - width) / 2,
    y: page.getHeight() - top - height,
    width,
    height
  });
  return true;
}

const TYPE_ROWS = [
  { key: 'Music', top: 142.6, box: { x0: 49.5, y0: 134.1, x1: 58.7, y1: 143.3 } },
  { key: 'Dance', top: 157.6, box: { x0: 49.5, y0: 149.2, x1: 58.7, y1: 158.4 } },
  { key: 'Theater', top: 172.7, box: { x0: 49.5, y0: 164.2, x1: 58.7, y1: 173.4 } },
  { key: 'Visual Arts', top: 187.7, box: { x0: 49.5, y0: 179.3, x1: 58.7, y1: 188.5 } },
  { key: 'Literary Arts', top: 204.2, box: { x0: 49.5, y0: 195.7, x1: 58.7, y1: 204.9 } }
];

const PERSONAL_FIELDS = [
  { key: 'name', label: 'Name', x: 122, top: 239.3, height: 14.9, maxWidth: 303 },
  { key: 'address', label: 'Address', x: 122, top: 254.2, height: 14.9, maxWidth: 303 },
  { key: 'presentAddress', label: 'Present address', x: 122, top: 269.1, height: 14.9, maxWidth: 303 },
  { key: 'dateOfBirth', label: 'Date of birth', x: 104, top: 283.8, height: 14.9, maxWidth: 192 },
  { key: 'age', label: 'Age', x: 332, top: 283.8, height: 14.9, maxWidth: 96 },
  { key: 'placeOfBirth', label: 'Place of birth', x: 122, top: 298.9, height: 14.9, maxWidth: 303 },
  { key: 'emailAddress', label: 'Email address', x: 122, top: 313.8, height: 14.9, maxWidth: 122 },
  { key: 'contactNumber', label: 'Contact number', x: 332, top: 313.8, height: 14.9, maxWidth: 97 },
  { key: 'fathersName', label: "Father's name", x: 122, top: 328.7, height: 14.9, maxWidth: 303 },
  { key: 'mothersName', label: "Mother's name", x: 122, top: 343.6, height: 14.9, maxWidth: 303 },
  { key: 'guardian', label: 'Guardian', x: 212, top: 358.5, height: 14.9, maxWidth: 215 },
  { key: 'guardianContactNumber', label: 'Guardian contact number', x: 212, top: 373.4, height: 14.9, maxWidth: 215 }
];

const EDUCATION_FIELDS = [
  { key: 'campus', label: 'Campus', x: 91, top: 403.3, height: 15, maxWidth: 275 },
  { key: 'srCode', label: 'SR code', x: 428, top: 403.3, height: 15, maxWidth: 146 },
  { key: 'college', label: 'College', x: 91, top: 418.3, height: 15, maxWidth: 225 },
  { key: 'program', label: 'Program', x: 370, top: 418.3, height: 15, maxWidth: 205 },
  { key: 'numberOfUnits', label: 'Number of units', x: 258.5, top: 433.4, height: 17.9, maxWidth: 88, align: 'center' }
];

const PARTICIPATION_TOPS = [489.8, 504.9, 519.9, 535.0, 550.0, 565.1, 580.1, 595.2];
const PARTICIPATION_COLUMNS = [
  { key: 'date', center: 77.1, maxWidth: 78 },
  { key: 'event', center: 213.3, maxWidth: 176 },
  { key: 'level', center: 388.8, maxWidth: 156 },
  { key: 'rank', center: 525.05, maxWidth: 97 }
];

const AFFILIATION_TOPS = [640.3, 655.4, 670.4, 685.5, 700.5];
const AFFILIATION_COLUMNS = [
  { key: 'position', center: 104.1, maxWidth: 130 },
  { key: 'organization', center: 323.1, maxWidth: 286 },
  { key: 'years', center: 525.05, maxWidth: 97 }
];

async function generatePerformerProfilePdf(raw, student = {}) {
  const data = raw && raw.performanceTypes ? raw : normalizeProfile(raw, student);
  const { document, ...fonts } = await openTemplate('performers-profile.pdf');
  const page = document.getPage(0);

  for (const type of TYPE_ROWS) {
    const selected = data.performanceTypes.includes(type.key);
    if (selected) drawX(page, type.box, fonts);
    if (selected && data.culturalGroup && data.culturalGroup !== NA) {
      drawFormValue(page, fonts, data.culturalGroup, {
        x: 158,
        top: type.top,
        maxWidth: 272
      });
    }
  }

  for (const field of PERSONAL_FIELDS.concat(EDUCATION_FIELDS)) {
    drawCellText(page, fonts, data[field.key], field);
  }

  if (data.idPhotoDataUrl) {
    clearArea(page, { x: 440, top: 312, width: 128, height: 18 });
  }
  await drawProfileImage(document, page, data.idPhotoDataUrl, {
    x: 436.1,
    top: 244.1,
    width: 137,
    height: 139
  }, '2x2 ID picture');

  if (data.firstSemester) drawX(page, { x0: 126.9, y0: 437.8, x1: 136.1, y1: 447.0 }, fonts);
  if (data.secondSemester) drawX(page, { x0: 324.9, y0: 437.8, x1: 334.1, y1: 447.0 }, fonts);

  data.participation.forEach((row, index) => {
    if (!hasRowValue(row)) return;
    const top = PARTICIPATION_TOPS[index];
    for (const column of PARTICIPATION_COLUMNS) {
      drawCellText(page, fonts, row[column.key], {
        x: column.center,
        top,
        height: 15.1,
        maxWidth: column.maxWidth,
        align: 'center',
        size: 8.8,
        label: `Participation ${column.key}`
      });
    }
  });

  data.affiliations.forEach((row, index) => {
    if (!hasRowValue(row)) return;
    const top = AFFILIATION_TOPS[index];
    for (const column of AFFILIATION_COLUMNS) {
      drawCellText(page, fonts, row[column.key], {
        x: column.center,
        top,
        height: 15.1,
        maxWidth: column.maxWidth,
        align: 'center',
        size: 8.8,
        label: `Organization affiliation ${column.key}`
      });
    }
  });

  if (data.certified) drawX(page, { x0: 40.5, y0: 716.8, x1: 50.7, y1: 727.0 }, fonts);

  await drawProfileImage(document, page, data.signatureImageDataUrl, {
    x: 255,
    top: 741,
    width: 102,
    height: 21
  }, 'Signature image');

  clearArea(page, { x: 194, top: 763, width: 222, height: 16 });
  drawCellText(page, fonts, data.signature === NA ? '' : data.signature, {
    label: 'Printed performer name',
    x: 305,
    top: 763,
    height: 15,
    maxWidth: 210,
    align: 'center',
    size: 9.5
  });
  drawRule(page, 200, 410, 776);

  if (data.dateSigned && data.dateSigned !== NA) {
    clearArea(page, { x: 194, top: 788, width: 222, height: 17 });
    drawCellText(page, fonts, `Date: ${data.dateSigned}`, {
      label: 'Date signed',
      x: 305,
      top: 789,
      height: 15,
      align: 'center',
      size: 10,
      maxWidth: 210
    });
  }

  return Buffer.from(await document.save());
}

function drawCertificateCopy(page, data, offset, fonts, drawSignatures = true) {
  // The template PDF has its placeholder text removed in advance, so values are
  // drawn directly onto the official layout without any white patches.
  drawText(page, data.campus, {
    x: 306, top: offset + 113.9, size: 10.4, maxWidth: 310, align: 'center', bold: true
  }, fonts);
  drawText(page, data.address, {
    x: 306, top: offset + 124.7, size: 8.3, maxWidth: 310, align: 'center', bold: true
  }, fonts);
  drawText(page, data.telephone, {
    x: 306, top: offset + 135.1, size: 8.5, maxWidth: 310, align: 'center'
  }, fonts);
  drawText(page, data.email, {
    x: 306, top: offset + 145.5, size: 9, maxWidth: 310, align: 'center'
  }, fonts);

  drawText(page, data.dateIssued, {
    x: 436, top: offset + 255.3, size: 9.9, maxWidth: 96
  }, fonts);
  drawText(page, data.studentName, {
    x: 224, top: offset + 299.7, size: 9.9, maxWidth: 236
  }, fonts);
  drawText(page, data.yearLevel, {
    x: 477, top: offset + 299.7, size: 9.9, maxWidth: 54
  }, fonts);
  drawText(page, data.program, {
    x: 80, top: offset + 332.2, size: 9.9, maxWidth: 139
  }, fonts);
  drawText(page, data.culturalGroup, {
    x: 350, top: offset + 332.2, size: 9.9, maxWidth: 177
  }, fonts);

  drawText(page, data.membershipStatement, {
    x: 109.8, top: offset + 368.7, size: 9.9, maxWidth: 440
  }, fonts);

  if (drawSignatures) {
    if (data.trainerName) {
      drawText(page, data.trainerName, {
        x: 192.3, top: offset + 441.6, size: 9.9, maxWidth: 95, align: 'center', bold: true
      }, fonts);
    }
    if (data.headName) {
      drawText(page, data.headName, {
        x: 419.9, top: offset + 441.6, size: 9.9, maxWidth: 95, align: 'center', bold: true
      }, fonts);
    }
  }
}

async function generateCertificatePdf(data) {
  const { document, ...fonts } = await openTemplate('certificate-of-membership.pdf');
  const page = document.getPage(0);

  // The official document contains two complete certificates. Both copies are
  // kept and filled with the same approved member information. Word pushes the
  // second copy's signatory block onto page 2, so its names are drawn there.
  drawCertificateCopy(page, data, 0, fonts);
  drawCertificateCopy(page, data, 493.0, fonts, false);

  const overflow = document.getPage(1);
  if (data.trainerName) {
    drawText(overflow, data.trainerName, {
      x: 192.3, top: 46.5, size: 9.9, maxWidth: 95, align: 'center', bold: true
    }, fonts);
  }
  if (data.headName) {
    drawText(overflow, data.headName, {
      x: 419.9, top: 46.5, size: 9.9, maxWidth: 95, align: 'center', bold: true
    }, fonts);
  }

  return Buffer.from(await document.save());
}

module.exports = {
  NA,
  clean,
  titleCase,
  sentenceCase,
  dateText,
  normalizeProfile,
  generatePerformerProfilePdf,
  generateCertificatePdf
};
