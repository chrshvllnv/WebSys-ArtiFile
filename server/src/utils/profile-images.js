const { AppError } = require('../middleware/error');

const MAX_IMAGE_BYTES = 225 * 1024;
const IMAGE_DATA_URL = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/i;

function parseProfileImage(dataUrl, label) {
  if (dataUrl === undefined || dataUrl === null || dataUrl === '') return null;
  if (typeof dataUrl !== 'string') {
    throw new AppError(`${label} must be a JPEG or PNG image.`, 400);
  }

  const match = IMAGE_DATA_URL.exec(dataUrl);
  if (!match) {
    throw new AppError(`${label} must be a JPEG or PNG image.`, 400);
  }

  const mimeType = `image/${match[1].toLowerCase()}`;
  const decoded = Buffer.from(match[2], 'base64');
  if (
    decoded.length === 0 ||
    decoded.length > MAX_IMAGE_BYTES ||
    decoded.toString('base64') !== match[2]
  ) {
    throw new AppError(`${label} must be no larger than ${Math.floor(MAX_IMAGE_BYTES / 1024)} KB.`, 400);
  }

  const buffer = Uint8Array.from(decoded);
  const isPng = mimeType === 'image/png' &&
    buffer.length >= 24 &&
    Buffer.from(buffer.subarray(0, 8)).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpeg = mimeType === 'image/jpeg' &&
    buffer.length >= 3 &&
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  if (!isPng && !isJpeg) {
    throw new AppError(`${label} file content does not match its image type.`, 400);
  }

  const dimensions = mimeType === 'image/png'
    ? {
      width: Buffer.from(buffer).readUInt32BE(16),
      height: Buffer.from(buffer).readUInt32BE(20)
    }
    : jpegDimensions(buffer);

  if (
    !dimensions ||
    !dimensions.width ||
    !dimensions.height ||
    dimensions.width > 8000 ||
    dimensions.height > 8000 ||
    dimensions.width * dimensions.height > 20000000
  ) {
    throw new AppError(`${label} has invalid image dimensions.`, 400);
  }

  return {
    buffer,
    mimeType,
    extension: mimeType === 'image/png' ? 'png' : 'jpg',
    width: dimensions.width,
    height: dimensions.height,
    dataUrl: `data:${mimeType};base64,${Buffer.from(buffer).toString('base64')}`
  };
}

function jpegDimensions(buffer) {
  const bytes = Buffer.from(buffer);
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    const length = bytes.readUInt16BE(offset + 2);

    if ([
      0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7,
      0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf
    ].includes(marker)) {
      return {
        height: bytes.readUInt16BE(offset + 5),
        width: bytes.readUInt16BE(offset + 7)
      };
    }

    if (length < 2) break;
    offset += length + 2;
  }
  return null;
}

function imageExtent(image, maxWidth, maxHeight) {
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
  return {
    width: Math.round(image.width * scale),
    height: Math.round(image.height * scale)
  };
}

module.exports = { MAX_IMAGE_BYTES, parseProfileImage, imageExtent };
