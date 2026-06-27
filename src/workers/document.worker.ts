import { Worker, Job } from 'bullmq';
import { redisConnection } from '../config/redis.config';
import { prisma } from '../config/db';
import { DocumentJobData } from '../services/queue.service';

console.log('Starting Document Processing Worker...');

const worker = new Worker(
  'document-processing',
  async (job: Job<DocumentJobData>) => {
    const { documentId, name, s3Key, mimeType } = job.data;
    console.log(`[Worker] Processing job ${job.id} for Document: ${name} (${documentId})`);

    // Simulate virus scan / document analysis (e.g., extracting keywords, OCR)
    console.log(`[Worker] Running virus scan for key: ${s3Key}...`);
    await new Promise((resolve) => setTimeout(resolve, 2000)); // mock scan time

    console.log(`[Worker] Extracting metadata from mimeType: ${mimeType}...`);
    await new Promise((resolve) => setTimeout(resolve, 1500)); // mock metadata extraction

    // Log the successful analysis in the DB
    try {
      const doc = await prisma.document.findUnique({
        where: { id: documentId },
      });

      if (!doc) {
        console.error(`[Worker] [Error] Document record not found in database: ${documentId}`);
        return;
      }

      // Add audit log
      await prisma.auditLog.create({
        data: {
          action: 'DOCUMENT_PROCESSED',
          metadata: JSON.stringify({
            documentId,
            name,
            mimeType,
            status: 'success',
            extractedTextLength: Math.floor(Math.random() * 5000) + 500,
          }),
          userId: doc.uploadedById,
        },
      });

      console.log(`[Worker] Successfully completed processing for document: ${documentId}`);
    } catch (dbError) {
      console.error(`[Worker] [Database Error] Failed to update process state for document: ${documentId}`, dbError);
      throw dbError; // Retry job
    }
  },
  {
    connection: redisConnection,
    concurrency: 2, // process up to 2 files concurrently
  }
);

worker.on('completed', (job) => {
  console.log(`[Worker] Job ${job.id} completed successfully!`);
});

worker.on('failed', (job, err) => {
  console.error(`[Worker] Job ${job?.id} failed with error: ${err.message}`);
});

export default worker;
