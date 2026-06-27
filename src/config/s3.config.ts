import { S3Client } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';

dotenv.config();

const provider = process.env.UPLOAD_PROVIDER || 'local';
const bucketName = process.env.AWS_S3_BUCKET || 'tenderdox-documents';

let s3Client: S3Client | null = null;

if (provider === 's3') {
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION || 'us-east-1';

  if (!accessKeyId || !secretAccessKey) {
    console.warn(
      'WARNING: AWS_ACCESS_KEY_ID or AWS_SECRET_ACCESS_KEY is not defined. S3 upload will fail if used.'
    );
  }

  s3Client = new S3Client({
    region,
    credentials: {
      accessKeyId: accessKeyId || 'dummy',
      secretAccessKey: secretAccessKey || 'dummy',
    },
  });
}

export { s3Client, bucketName, provider };
