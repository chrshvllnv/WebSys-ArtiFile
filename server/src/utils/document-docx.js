const {
  AlignmentType,
  BorderStyle,
  Document,
  PageOrientation,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType
} = require('docx');
const { clean, titleCase, dateText } = require('./document-pdf');

const FONT = 'Times New Roman';
const MAROON = '5E1420';

function paragraph(text, options = {}) {
  return new Paragraph({
    alignment: options.alignment || AlignmentType.CENTER,
    spacing: { before: options.before || 0, after: options.after || 0 },
    children: [
      new TextRun({
        text,
        font: FONT,
        size: options.size || 22,
        bold: Boolean(options.bold),
        italics: Boolean(options.italics),
        color: options.color || '000000'
      })
    ]
  });
}

function signatureLine(label, name) {
  return new TableCell({
    width: { size: 50, type: WidthType.PERCENTAGE },
    verticalAlign: VerticalAlign.BOTTOM,
    children: [
      paragraph(name || '________________________', {
        size: 22,
        after: 40
      }),
      paragraph(label, { size: 20 }),
      paragraph('', { size: 20 })
    ]
  });
}

// Generates a Word (.docx) certificate using the field order and wording of
// the uploaded "Certificate of Membership.doc" template. Empty values become
// N/A; the membership end date is always Present.
async function generateCertificateDocx({
  fullName,
  yearLevel,
  program,
  culturalGroup,
  memberFrom,
  dateIssued,
  campus,
  address,
  telephone,
  email
}) {
  const headerParagraphs = [
    paragraph('Republic of the Philippines', { size: 22, after: 60 }),
    paragraph('BATANGAS STATE UNIVERSITY', { size: 32, bold: true, after: 80 }),
    paragraph('The National Engineering University', { size: 22, after: 60 }),
    paragraph(clean(campus), { size: 20, after: 40 }),
    paragraph(clean(address), { size: 18, after: 40 }),
    paragraph(clean(telephone), { size: 18, after: 40 }),
    paragraph(clean(email), { size: 18, after: 140 }),
    paragraph('Office of Culture and Arts', { size: 28, bold: true, color: MAROON, after: 120 }),
    paragraph('CERTIFICATE OF MEMBERSHIP', { size: 36, bold: true, color: MAROON, after: 200 }),
    paragraph(`Date: ${dateText(dateIssued || memberFrom)}`, { size: 20, after: 200 })
  ];

  const bodyParagraphs = [
    paragraph('This is to certify that Mr./Ms.', { size: 24, after: 100 }),
    paragraph(titleCase(fullName), { size: 30, bold: true, after: 100 }),
    paragraph(`${clean(yearLevel)} — ${clean(program)}`, { size: 22, after: 80 }),
    paragraph('passed the series of audition for', { size: 24, after: 100 }),
    paragraph(titleCase(culturalGroup), { size: 28, bold: true, color: MAROON, after: 180 }),
    paragraph(
      `He/She has been an active member from ${dateText(memberFrom)} to Present.`,
      { size: 24, after: 260 }
    )
  ];

  const signatures = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.NONE },
      left: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
      insideHorizontal: { style: BorderStyle.NONE },
      insideVertical: { style: BorderStyle.NONE }
    },
    rows: [
      new TableRow({
        children: [
          signatureLine('Trainer', ''),
          signatureLine('Head, Culture and Arts', '')
        ]
      })
    ]
  });

  const doc = new Document({
    creator: 'Office of Culture and Arts',
    title: 'Certificate of Membership',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
            size: { orientation: PageOrientation.LANDSCAPE }
          }
        },
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 12, color: MAROON },
              bottom: { style: BorderStyle.SINGLE, size: 12, color: MAROON },
              left: { style: BorderStyle.SINGLE, size: 12, color: MAROON },
              right: { style: BorderStyle.SINGLE, size: 12, color: MAROON }
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: 360, bottom: 360, left: 420, right: 420 },
                    children: [...headerParagraphs, ...bodyParagraphs, signatures]
                  })
                ]
              })
            ]
          })
        ]
      }
    ]
  });

  return Packer.toBuffer(doc);
}

module.exports = { generateCertificateDocx };
