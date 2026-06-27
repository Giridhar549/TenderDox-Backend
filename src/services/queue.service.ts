import { Queue } from 'bullmq';
import { redisConnection } from '../config/redis.config';

// Initialize the document processing queue
export const documentQueue = new Queue('document-processing', {
  connection: redisConnection,
});

export interface DocumentJobData {
  documentId: string;
  name: string;
  s3Key: string;
  s3Url: string;
  mimeType: string;
}

/**
 * Dispatch a background job to process the uploaded document
 */
export async function dispatchDocumentProcessing(data: DocumentJobData) {
  try {
    const job = await documentQueue.add('process-document', data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
    });
    console.log(`Dispatched background document processing job: ${job.id} for document: ${data.documentId}`);
    return job;
  } catch (error) {
    console.error(`Failed to dispatch document processing job for document: ${data.documentId}`, error);
    throw error;
  }
}
