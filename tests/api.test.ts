import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/config/db';
import { generateToken } from '../src/utils/auth.utils';
import { Role, TenderStatus } from '@prisma/client';

// Mock DB client
jest.mock('../src/config/db', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    tender: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
    },
  },
}));

// Mock Queue Dispatcher
jest.mock('../src/services/queue.service', () => ({
  dispatchDocumentProcessing: jest.fn().mockResolvedValue({ id: 'job-123' }),
}));

describe('TenderDox API Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /health', () => {
    it('should return 200 health check status', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('OK');
    });
  });

  describe('POST /api/auth/signup', () => {
    it('should create a new user successfully', async () => {
      const mockUserData = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        role: Role.BIDDER,
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.user.create as jest.Mock).mockResolvedValue(mockUserData);
      (prisma.auditLog.create as jest.Mock).mockResolvedValue({ id: 'log-1' });

      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          email: 'test@example.com',
          password: 'password123',
          name: 'Test User',
        });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('test@example.com');
      expect(prisma.user.create).toHaveBeenCalledTimes(1);
    });

    it('should fail registration if email is already taken', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: 'existing' });

      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          email: 'test@example.com',
          password: 'password123',
          name: 'Test User',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('already exists');
    });
  });

  describe('Tenders Endpoints with RBAC', () => {
    let bidderToken: string;
    let adminToken: string;

    beforeAll(() => {
      bidderToken = generateToken({
        userId: 'bidder-id',
        email: 'bidder@example.com',
        role: Role.BIDDER,
      });

      adminToken = generateToken({
        userId: 'admin-id',
        email: 'admin@example.com',
        role: Role.ADMIN,
      });
    });

    describe('POST /api/tenders', () => {
      it('should allow Admin to create a tender', async () => {
        const mockTender = {
          id: 'tender-1',
          title: 'Construction project',
          description: 'A major construction project description.',
          status: TenderStatus.DRAFT,
          createdById: 'admin-id',
        };

        (prisma.tender.create as jest.Mock).mockResolvedValue(mockTender);

        const res = await request(app)
          .post('/api/tenders')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            title: 'Construction project',
            description: 'A major construction project description.',
          });

        expect(res.status).toBe(201);
        expect(res.body.title).toBe('Construction project');
        expect(prisma.tender.create).toHaveBeenCalledTimes(1);
      });

      it('should forbid Bidder from creating a tender', async () => {
        const res = await request(app)
          .post('/api/tenders')
          .set('Authorization', `Bearer ${bidderToken}`)
          .send({
            title: 'Illegal project',
            description: 'I am a bidder and should not do this.',
          });

        expect(res.status).toBe(403);
        expect(res.body.error).toContain('Forbidden');
      });
    });

    describe('GET /api/tenders', () => {
      it('should return list of tenders for authenticated users', async () => {
        (prisma.tender.findMany as jest.Mock).mockResolvedValue([
          { id: 't-1', title: 'Tender One', status: 'DRAFT' },
        ]);

        const res = await request(app)
          .get('/api/tenders')
          .set('Authorization', `Bearer ${bidderToken}`);

        expect(res.status).toBe(200);
        expect(res.body.length).toBe(1);
      });

      it('should return 401 if request is unauthenticated', async () => {
        const res = await request(app).get('/api/tenders');
        expect(res.status).toBe(401);
      });
    });
  });
});
