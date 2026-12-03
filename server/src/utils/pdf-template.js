const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

const TEMPLATE_DIR = path.resolve(__dirname, '..', '..', 'templates');

function sanitize(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019\u201a\u201b]/g, "'")
    .replace(/[\u201c\u201d\u201e]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\t/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function openTemplate(templateName) {
  const file = path.join(TEMPLATE_DIR, templateName);
  if (!fs.existsSync(file)) {
    throw new Error(`PDF template not found: ${templateName}`);
  }
  const document = await PDFDocument.load(fs.readFileSync(file));
  const regular = await document.embedFont(StandardFonts.TimesRoman);
  const bold = await document.embedFont(StandardFonts.TimesRomanBold);
  const italic = await document.embedFont(StandardFonts.TimesRomanItalic);
  return { document, regular, bold, italic };
}

// Coordinates in this module are measured from the top-left of the page, which
// matches the coordinates reported by the official Word-generated PDFs. This
// makes the field positions easy to audit against the source form.
function topToBottom(page, top) {
  return page.getHeight() - top;
}

function fitSize(text, font, size, maxWidth) {
  if (!maxWidth) return size;
  const width = font.widthOfTextAtSize(text, size);
  if (width <= maxWidth) return size;
  const scaled = size * (maxWidth / width);
  return Math.max(6, Math.min(size, scaled));
}

function truncate(text, font, size, maxWidth) {
  if (!maxWidth || font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let output = text;
  while (output.length > 1 && font.widthOfTextAtSize(`${output}...`, size) > maxWidth) {
    output = output.slice(0, -1);
  }
  return `${output}...`;
}

function drawText(page, text, options, fonts) {
  const value = sanitize(text);
  if (!value) return;

  const font = options.bold ? fonts.bold : options.italic ? fonts.italic : fonts.regular;
  let size = options.size || 10;
  size = fitSize(value, font, size, options.maxWidth);
  const rendered = truncate(value, font, size, options.maxWidth);
  const width = font.widthOfTextAtSize(rendered, size);

  let x = options.x || 0;
  if (options.align === 'center') x -= width / 2;
  if (options.align === 'right') x -= width;

  page.drawText(rendered, {
    x,
    y: topToBottom(page, options.top),
    size,
    font,
    color: options.color || rgb(0, 0, 0)
  });
}

function clearArea(page, { x, top, width, height }) {
  page.drawRectangle({
    x,
    y: topToBottom(page, top + height),
    width,
    height,
    color: rgb(1, 1, 1)
  });
}

function drawX(page, box, fonts) {
  const size = Math.max(7, (box.y1 - box.y0) * 0.82);
  page.drawText('X', {
    x: box.x0 + 1.1,
    y: topToBottom(page, box.y1 - 1.3),
    size,
    font: fonts.bold,
    color: rgb(0, 0, 0)
  });
}

function drawRule(page, x1, x2, top, thickness = 0.6) {
  page.drawLine({
    start: { x: x1, y: topToBottom(page, top) },
    end: { x: x2, y: topToBottom(page, top) },
    thickness,
    color: rgb(0, 0, 0)
  });
}

module.exports = {
  openTemplate,
  sanitize,
  drawText,
  clearArea,
  drawX,
  drawRule,
  TEMPLATE_DIR
};
