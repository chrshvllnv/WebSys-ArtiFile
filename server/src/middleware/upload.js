const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { AppError } = require('./error');
const { assertRealFileType } = require('../utils/files');
const { saveFile } = require('../utils/file-store');

const HARD_MAX_BYTES = 20 * 1024 * 1024;
const storage = multer.memoryStorage();

function makeUpload(fieldName, rulesProvider) {
  // Parse first, then resolve the requirement rules. Multipart fields such as
  // requirementKey are only available in req.body after multer has run.
  const upload = multer({
    storage,
    limits: { fileSize: HARD_MAX_BYTES, files: 1 }
  }).single(fieldName);

  return (req, res, next) => {
    upload(req, res, async (uploadError) => {
      if (uploadError) {
        if (uploadError.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError('The uploaded file exceeds the maximum allowed size.', 400));
        }
        return next(new AppError(`Upload failed: ${uploadError.message}`, 400));
      }

      if (!req.file) {
        return next(new AppError('No file was selected. Please choose a document to upload.', 400));
      }

      try {
        const rules = await rulesProvider(req);
        const allowedMimeTypes = Array.isArray(rules.allowedMimeTypes) ? rules.allowedMimeTypes : [];
        const allowedExtensions = (Array.isArray(rules.allowedExtensions) ? rules.allowedExtensions : [])
          .map((value) => String(value).replace(/^\./, '').toLowerCase());
        const maxBytes = Number(rules.maxFileSizeMb || 5) * 1024 * 1024;
        const extension = path.extname(req.file.originalname).toLowerCase().replace('.', '');

        if (!allowedMimeTypes.includes(req.file.mimetype) || !allowedExtensions.includes(extension)) {
          throw new AppError(
            `Invalid file type. Allowed formats: ${allowedExtensions.map((ext) => `.${ext}`).join(', ')}.`,
            400
          );
        }

        if (req.file.size > maxBytes) {
          throw new AppError(`The file exceeds the ${rules.maxFileSizeMb} MB limit.`, 400);
        }

        assertRealFileType(req.file.buffer, allowedMimeTypes);

        const key = `${crypto.randomUUID()}${extension ? `.${extension}` : ''}`;
        await saveFile(key, req.file.buffer);
        req.file.filename = key;
        return next();
      } catch (error) {
        return next(error);
      }
    });
  };
}

const RESOURCE_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg'
];

// Resource files (manual, forms, certificate templates) are not application
// submissions, so they do not need a requirement row. They are stored in the
// same PostgreSQL byte store so uploads work on serverless deployments.
function makeResourceUpload(fieldName = 'file') {
  const upload = multer({
    storage,
    limits: { fileSize: HARD_MAX_BYTES, files: 1 }
  }).single(fieldName);

  return (req, res, next) => {
    upload(req, res, async (uploadError) => {
      if (uploadError) {
        return next(new AppError(`Upload failed: ${uploadError.message}`, 400));
      }
      if (!req.file) {
        return next(new AppError('No file was selected.', 400));
      }

      const extension = path.extname(req.file.originalname).toLowerCase().replace('.', '');
      if (!['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'].includes(extension)) {
        return next(new AppError('Allowed resource formats: PDF, DOC, DOCX, PNG, JPG.', 400));
      }

      const mimeType = RESOURCE_MIME_TYPES.find((type) =>
        type.endsWith(extension) ||
        (extension === 'jpg' && type === 'image/jpeg') ||
        (extension === 'doc' && type === 'application/msword') ||
        (extension === 'docx' && type.includes('wordprocessingml'))
      ) || req.file.mimetype || 'application/octet-stream';

      try {
        const key = `${crypto.randomUUID()}.${extension}`;
        await saveFile(key, req.file.buffer, mimeType);
        req.file.filename = key;
        return next();
      } catch (error) {
        return next(error);
      }
    });
  };
}

module.exports = { makeUpload, makeResourceUpload };
