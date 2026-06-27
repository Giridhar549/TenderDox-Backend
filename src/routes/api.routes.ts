import { Router } from 'express';
import { signup, login, getProfile } from '../controllers/auth.controller';
import { createTender, getTenders, getTenderById, uploadDocument } from '../controllers/tender.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { upload } from '../middleware/upload.middleware';
import { Role } from '@prisma/client';

const router = Router();

// Auth Routes
router.post('/auth/signup', signup);
router.post('/auth/login', login);
router.get('/auth/me', authenticate, getProfile);

// Tender Routes
router.get('/tenders', authenticate, getTenders);
router.get('/tenders/:id', authenticate, getTenderById);

// Create Tender (RBAC: Admin & Reviewer roles only)
router.post('/tenders', authenticate, authorize([Role.ADMIN, Role.REVIEWER]), createTender);

// Document upload route (authenticated)
router.post('/tenders/:id/documents', authenticate, upload.single('file'), uploadDocument);

export default router;
