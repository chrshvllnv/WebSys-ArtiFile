const fs = require('fs');
const path = require('path');
const { unzipSync, zipSync, strFromU8, strToU8 } = require('fflate');
const { imageExtent } = require('./profile-images');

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
function nextRelationshipId(xml) {
  const ids = Array.from(xml.matchAll(/\bId="rId(\d+)"/g), (match) => Number(match[1]));
  return `rId${Math.max(0, ...ids) + 1}`;
}

function imageRun(relationshipId, name, width, height, imageId, printedName = '') {
  const nameRun = printedName
    ? `<w:r><w:br/></w:r><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="16"/><w:szCs w:val="16"/></w:rPr><w:t>${escapeXml(printedName)}</w:t></w:r>`
    : '';
  return `<w:r><w:drawing xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${width}" cy="${height}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${imageId}" name="${name}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${imageId}" name="${name}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relationshipId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${width}" cy="${height}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>${nameRun}`;
}

function replaceRun(xml, marker, replacement) {
  const markerIndex = xml.indexOf(marker);
  if (markerIndex < 0) {
    throw new Error(`Document image placeholder not found: ${marker}`);
  }
  const runStarts = Array.from(
    xml.slice(0, markerIndex).matchAll(/<w:r(?:\s[^>]*)?>/g),
    (match) => match.index
  );
  const runStart = runStarts[runStarts.length - 1];
  const runEnd = xml.indexOf('</w:r>', markerIndex);
  if (runStart < 0 || runEnd < 0) {
    throw new Error(`Document image placeholder is not inside a text run: ${marker}`);
  }
  return `${xml.slice(0, runStart)}${replacement}${xml.slice(runEnd + '</w:r>'.length)}`;
}

function appendImageRelationship(archive, relationshipId, target, contentType) {
  const relationshipPath = 'word/_rels/document.xml.rels';
  let relationships = strFromU8(archive[relationshipPath]);
  relationships = relationships.replace(
    '</Relationships>',
    `<Relationship Id="${relationshipId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${target}"/></Relationships>`
  );
  archive[relationshipPath] = strToU8(relationships);

  const extension = path.extname(target).slice(1);
  let contentTypes = strFromU8(archive['[Content_Types].xml']);
  if (!contentTypes.includes(`Extension="${extension}"`)) {
    contentTypes = contentTypes.replace(
      '</Types>',
      `<Default Extension="${extension}" ContentType="${contentType}"/></Types>`
    );
    archive['[Content_Types].xml'] = strToU8(contentTypes);
  }
}

function insertImages(archive, xml, images) {
  let result = xml;

  images.forEach((entry, index) => {
    const extension = entry.image.extension;
    const target = `profile-${index + 1}.${extension}`;
    const relationships = strFromU8(archive['word/_rels/document.xml.rels']);
    const relationshipId = nextRelationshipId(relationships);
    const extent = imageExtent(entry.image, entry.maxWidth, entry.maxHeight);
    const drawing = imageRun(
      relationshipId,
      entry.name,
      extent.width,
      extent.height,
      index + 10,
      entry.printedName
    );

    result = replaceRun(result, entry.marker, drawing);
    archive[`word/media/${target}`] = new Uint8Array(entry.image.buffer);
    appendImageRelationship(
      archive,
      relationshipId,
      target,
      entry.image.mimeType
    );
  });

  return result;
}

function compactPerformerProfileRows(xml) {
  // Keep the official continuation tables and privacy notice within two pages
  // while allowing Word to expand any row whose text wraps.
  return xml.replace(
    /<w:trHeight w:val="(?:288|291)" w:hRule="atLeast"\/>/g,
    '<w:trHeight w:val="250" w:hRule="atLeast"/>'
  );
}

function renderDocx(templateName, values, images = []) {
  const templatePath = path.join(TEMPLATE_DIR, templateName);
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Document template not found: ${templateName}`);
  }

  const archive = unzipSync(new Uint8Array(fs.readFileSync(templatePath)));
  const partNames = Object.keys(archive).filter((name) => TEXT_PART.test(name));

  for (const name of partNames) {
    let xml = strFromU8(archive[name]);
    if (name === 'word/document.xml' && images.length) {
      xml = insertImages(archive, xml, images);
    }
    if (name === 'word/document.xml' && templateName === 'performers-profile.docx') {
      xml = compactPerformerProfileRows(xml);
    }
    archive[name] = strToU8(replaceTokens(xml, values));
  }

  // 2020-01-01 keeps the archive deterministic while staying inside the ZIP
  // timestamp range supported by fflate (1980-2099).
  return Buffer.from(zipSync(archive, { level: 6, mtime: new Date('2020-01-01T00:00:00Z') }));
}

module.exports = { renderDocx, TEMPLATE_DIR };
