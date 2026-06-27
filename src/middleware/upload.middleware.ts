import multer from 'multer';
import multerS3 from 'multer-s3';
import { s3Client, bucketName, provider } from '../config/s3.config';
import fs from 'fs';
import path from 'path';

// Local storage fallback configuration
const localUploadDir = process.env.LOCAL_UPLOAD_DIR || './uploads';

if (provider === 'local') {
  const absolutePath = path.resolve(localUploadDir);
  if (!fs.existsSync(absolutePath)) {
    fs.mkdirSync(absolutePath, { recursive: true });
  }
}

let storage: multer.StorageEngine;

if (provider === 's3' && s3Client) {
  storage = multerS3({
    s3: s3Client,
    bucket: bucketName,
    metadata: (_req, file, cb) => {
      cb(null, { fieldName: file.fieldname });
    },
    key: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      cb(null, `tenders/${uniqueSuffix}-${file.originalname}`);
    },
  });
} else {
  // Use local disk storage
  storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, localUploadDir);
    },
    filename: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      cb(null, `${uniqueSuffix}-${file.originalname}`);
    },
  });
}

// Max file size 10MB, filter for PDFs, DOC, DOCX and ZIPs
export const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimeTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/zip',
      'application/x-zip-compressed',
    ];
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, Word, and ZIP files are allowed.'));
    }
  },
});

/**
 * Normalizes file upload results from both S3 and Local storage
 */
export function getUploadedFileInfo(file: Express.Multer.File) {
  if (provider === 's3') {
    // multerS3 files have 'location' and 'key' property
    const s3File = file as Express.Multer.File & { location?: string; key?: string };
    return {
      name: file.originalname,
      s3Url: s3File.location || '',
      s3Key: s3File.key || s3File.filename || '',
      size: file.size,
      mimeType: file.mimetype,
    };
  } else {
    // Local storage details
    const relativeUrl = `/uploads/${file.filename}`;
    return {
      name: file.originalname,
      s3Url: relativeUrl, // Representing local path as local URL
      s3Key: file.filename,
      size: file.size,
      mimeType: file.mimetype,
    };
  }
}
