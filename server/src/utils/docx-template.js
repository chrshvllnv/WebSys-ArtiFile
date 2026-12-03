const fs = require('fs');
const path = require('path');
const { unzipSync, zipSync, strFromU8, strToU8 } = require('fflate');

const TEMPLATE_DIR = path.resolve(__dirname, '..', '..', 'templates');

const TEXT_PART = /^word\/(document|header\d*|footer\d*)\.xml$/;

function escapeXml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function replaceTokens(xml, values) {
  return xml.replace(/\{\{([A-Z0-9_]+)\}\}/g, (marker, key) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) {
      return '';
    }
    const value = values[key];
    // Word stores legacy checkbox state in a w:val attribute, where 1 means
    // checked and 0 means unchecked. Text values are XML-escaped instead.
    if (typeof value === 'boolean') {
      return value ? '1' : '0';
    }
    return escapeXml(value);
  });
}

// Fills the official Word template while leaving every other OOXML part
// (styles, fonts, images, page setup, headers, footers and tables) untouched.
function renderDocx(templateName, values) {
  const templatePath = path.join(TEMPLATE_DIR, templateName);
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Document template not found: ${templateName}`);
  }

  const archive = unzipSync(new Uint8Array(fs.readFileSync(templatePath)));
  const partNames = Object.keys(archive).filter((name) => TEXT_PART.test(name));

  for (const name of partNames) {
    const xml = strFromU8(archive[name]);
    archive[name] = strToU8(replaceTokens(xml, values));
  }

  // 2020-01-01 keeps the archive deterministic while staying inside the ZIP
  // timestamp range supported by fflate (1980-2099).
  return Buffer.from(zipSync(archive, { level: 6, mtime: new Date('2020-01-01T00:00:00Z') }));
}

module.exports = { renderDocx, TEMPLATE_DIR };
