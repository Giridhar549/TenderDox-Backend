import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { getUploadedFileInfo } from '../middleware/upload.middleware';
import { dispatchDocumentProcessing } from '../services/queue.service';
import { TenderStatus } from '@prisma/client';
import { z } from 'zod';

const createTenderSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(5),
  status: z.nativeEnum(TenderStatus).optional(),
});

/**
 * Create a new tender
 */
export async function createTender(req: AuthenticatedRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const validatedData = createTenderSchema.parse(req.body);

    const tender = await prisma.tender.create({
      data: {
        title: validatedData.title,
        description: validatedData.description,
        status: validatedData.status || TenderStatus.DRAFT,
        createdById: req.user.userId,
      },
    });

    // Create Audit Log
    await prisma.auditLog.create({
      data: {
        action: 'TENDER_CREATE',
        metadata: JSON.stringify({ tenderId: tender.id, title: tender.title }),
        userId: req.user.userId,
      },
    });

    return res.status(201).json(tender);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    console.error('Create tender error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * List all tenders
 */
export async function getTenders(req: AuthenticatedRequest, res: Response) {
  try {
    const tenders = await prisma.tender.findMany({
      include: {
        _count: {
          select: { documents: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return res.status(200).json(tenders);
  } catch (error) {
    console.error('Get tenders error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Retrieve a specific tender by ID, with associated documents
 */
export async function getTenderById(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;
    const tender = await prisma.tender.findUnique({
      where: { id },
      include: {
        documents: {
          orderBy: { createdAt: 'desc' },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!tender) {
      return res.status(404).json({ error: 'Tender not found' });
    }

    return res.status(200).json(tender);
  } catch (error) {
    console.error('Get tender by ID error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Upload a document and attach it to a tender
 */
export async function uploadDocument(req: AuthenticatedRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id: tenderId } = req.params;

    // Verify Tender exists
    const tender = await prisma.tender.findUnique({
      where: { id: tenderId },
    });

    if (!tender) {
      return res.status(404).json({ error: 'Tender not found' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded or file format not allowed.' });
    }

    // Extract normalized file details
    const fileInfo = getUploadedFileInfo(req.file);

    // Create Database Document record
    const document = await prisma.document.create({
      data: {
        name: fileInfo.name,
        s3Url: fileInfo.s3Url,
        s3Key: fileInfo.s3Key,
        size: fileInfo.size,
        mimeType: fileInfo.mimeType,
        tenderId: tender.id,
        uploadedById: req.user.userId,
      },
    });

    // Create Audit Log
    await prisma.auditLog.create({
      data: {
        action: 'DOCUMENT_UPLOAD',
        metadata: JSON.stringify({ documentId: document.id, name: document.name, tenderId }),
        userId: req.user.userId,
      },
    });

    // Dispatch background worker processing job
    await dispatchDocumentProcessing({
      documentId: document.id,
      name: document.name,
      s3Key: document.s3Key,
      s3Url: document.s3Url,
      mimeType: document.mimeType,
    });

    return res.status(201).json({
      message: 'Document uploaded successfully and queued for background verification.',
      document,
    });
  } catch (error) {
    console.error('Upload document error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
