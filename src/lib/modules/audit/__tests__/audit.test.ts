/**
 * Audit Service Tests
 */

import { auditService } from '../service';
import { AuditAction } from '../types';

// Mock the db module
jest.mock('@/lib/db', () => ({
  prisma: {
    auditLog: {
      create: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
  },
}));

import { prisma } from '@/lib/db';

describe('Audit Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('logAction', () => {
    it('should create an audit log entry with all required fields', async () => {
      const mockEntry = {
        id: 'audit-123',
        user_id: 'user-456',
        action: AuditAction.LOGIN,
        resource_type: 'User',
        resource_id: 'user-456',
        ip_address: '192.168.1.1',
        user_agent: 'Mozilla/5.0',
        metadata: undefined,
        created_at: new Date(),
      };

      (prisma.auditLog.create as any).mockResolvedValueOnce(mockEntry);

      const result = await auditService.logAction({
        userId: 'user-456',
        action: AuditAction.LOGIN,
        resourceType: 'User',
        resourceId: 'user-456',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
      });

      expect(result.id).toBe('audit-123');
      expect(result.action).toBe(AuditAction.LOGIN);
      expect(result.resource_type).toBe('User');

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          user_id: 'user-456',
          action: AuditAction.LOGIN,
          resource_type: 'User',
          resource_id: 'user-456',
          ip_address: '192.168.1.1',
          user_agent: 'Mozilla/5.0',
          metadata: undefined,
        },
      });
    });

    it('should allow metadata without sensitive data', async () => {
      const mockEntry = {
        id: 'audit-123',
        user_id: 'user-456',
        action: AuditAction.GUIDE_GENERATED,
        resource_type: 'Guide',
        resource_id: 'guide-789',
        ip_address: null,
        user_agent: null,
        metadata: { guide_version: '2.1', generation_ms: 5000 },
        created_at: new Date(),
      };

      (prisma.auditLog.create as any).mockResolvedValueOnce(mockEntry);

      const result = await auditService.logAction({
        userId: 'user-456',
        action: AuditAction.GUIDE_GENERATED,
        resourceType: 'Guide',
        resourceId: 'guide-789',
        metadata: { guide_version: '2.1', generation_ms: 5000 },
      });

      expect(result.metadata).toEqual({ guide_version: '2.1', generation_ms: 5000 });
    });

    it('should reject metadata containing email address', async () => {
      await expect(
        auditService.logAction({
          userId: 'user-456',
          action: AuditAction.PHI_ACCESS,
          resourceType: 'User',
          metadata: { accessed_user: 'john@example.com' },
        }),
      ).rejects.toThrow(/email/i);
    });

    it('should reject metadata containing phone number', async () => {
      await expect(
        auditService.logAction({
          userId: 'user-456',
          action: AuditAction.PHI_ACCESS,
          resourceType: 'User',
          metadata: { contact: '555-123-4567' },
        }),
      ).rejects.toThrow(/phone/i);
    });

    it('should reject metadata containing SSN', async () => {
      await expect(
        auditService.logAction({
          userId: 'user-456',
          action: AuditAction.PHI_ACCESS,
          resourceType: 'User',
          metadata: { identifier: '123-45-6789' },
        }),
      ).rejects.toThrow(/SSN/i);
    });

    it('should reject metadata with email field name', async () => {
      await expect(
        auditService.logAction({
          userId: 'user-456',
          action: AuditAction.PHI_ACCESS,
          resourceType: 'User',
          metadata: { email: 'john@example.com' },
        }),
      ).rejects.toThrow(/sensitive/i);
    });

    it('should reject metadata with encrypted_name field', async () => {
      await expect(
        auditService.logAction({
          userId: 'user-456',
          action: AuditAction.PHI_UPDATE,
          resourceType: 'User',
          metadata: { encrypted_name: 'some_encrypted_value' },
        }),
      ).rejects.toThrow(/sensitive/i);
    });

    it('should reject nested metadata with sensitive fields', async () => {
      await expect(
        auditService.logAction({
          userId: 'user-456',
          action: AuditAction.PHI_ACCESS,
          resourceType: 'User',
          metadata: {
            context: {
              user_email: 'john@example.com',
            },
          },
        }),
      ).rejects.toThrow(/email/i);
    });

    it('should handle all audit actions', async () => {
      const mockEntry = {
        id: 'audit-123',
        user_id: 'user-456',
        action: AuditAction.LIFECYCLE_TRANSITION,
        resource_type: 'User',
        resource_id: 'user-456',
        ip_address: null,
        user_agent: null,
        metadata: { from_state: 'lead', to_state: 'booked' },
        created_at: new Date(),
      };

      (prisma.auditLog.create as any).mockResolvedValueOnce(mockEntry);

      const result = await auditService.logAction({
        userId: 'user-456',
        action: AuditAction.LIFECYCLE_TRANSITION,
        resourceType: 'User',
        resourceId: 'user-456',
        metadata: { from_state: 'lead', to_state: 'booked' },
      });

      expect(result.action).toBe(AuditAction.LIFECYCLE_TRANSITION);
    });
  });

  describe('getAuditLog', () => {
    const adminUserId = 'admin-123';
    const regularUserId = 'user-456';

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should allow admin to query audit logs', async () => {
      const adminUser = {
        id: adminUserId,
        role: 'ADMIN',
      };

      const mockEntries = [
        {
          id: 'audit-1',
          user_id: 'user-456',
          action: AuditAction.LOGIN,
          resource_type: 'User',
          resource_id: 'user-456',
          ip_address: '192.168.1.1',
          user_agent: null,
          metadata: undefined,
          created_at: new Date(),
        },
      ];

      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.auditLog.count as any).mockResolvedValueOnce(1);
      (prisma.auditLog.findMany as any).mockResolvedValueOnce(mockEntries);

      const result = await auditService.getAuditLog({}, adminUserId);

      expect(result.entries).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.limit).toBe(100);
      expect(result.offset).toBe(0);
    });

    it('should deny non-admin access to audit logs', async () => {
      const regularUser = {
        id: regularUserId,
        role: 'CLIENT',
      };

      (prisma.user.findUnique as any).mockResolvedValueOnce(regularUser);

      await expect(auditService.getAuditLog({}, regularUserId)).rejects.toThrow(/Access denied/);
    });

    it('should filter by userId', async () => {
      const adminUser = { id: adminUserId, role: 'ADMIN' };
      const mockEntries: unknown[] = [];

      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.auditLog.count as any).mockResolvedValueOnce(0);
      (prisma.auditLog.findMany as any).mockResolvedValueOnce(mockEntries);

      await auditService.getAuditLog({ userId: 'user-456' }, adminUserId);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            user_id: 'user-456',
          }),
        }),
      );
    });

    it('should filter by action', async () => {
      const adminUser = { id: adminUserId, role: 'ADMIN' };
      const mockEntries: unknown[] = [];

      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.auditLog.count as any).mockResolvedValueOnce(0);
      (prisma.auditLog.findMany as any).mockResolvedValueOnce(mockEntries);

      await auditService.getAuditLog({ action: AuditAction.LOGIN }, adminUserId);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            action: AuditAction.LOGIN,
          }),
        }),
      );
    });

    it('should filter by resourceType', async () => {
      const adminUser = { id: adminUserId, role: 'ADMIN' };
      const mockEntries: unknown[] = [];

      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.auditLog.count as any).mockResolvedValueOnce(0);
      (prisma.auditLog.findMany as any).mockResolvedValueOnce(mockEntries);

      await auditService.getAuditLog({ resourceType: 'Guide' }, adminUserId);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            resource_type: 'Guide',
          }),
        }),
      );
    });

    it('should filter by date range', async () => {
      const adminUser = { id: adminUserId, role: 'ADMIN' };
      const startDate = new Date('2026-01-01');
      const endDate = new Date('2026-12-31');
      const mockEntries: unknown[] = [];

      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.auditLog.count as any).mockResolvedValueOnce(0);
      (prisma.auditLog.findMany as any).mockResolvedValueOnce(mockEntries);

      await auditService.getAuditLog({ dateRange: { startDate, endDate } }, adminUserId);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            created_at: {
              gte: startDate,
              lte: endDate,
            },
          }),
        }),
      );
    });

    it('should handle pagination', async () => {
      const adminUser = { id: adminUserId, role: 'ADMIN' };
      const mockEntries: unknown[] = [];

      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.auditLog.count as any).mockResolvedValueOnce(250);
      (prisma.auditLog.findMany as any).mockResolvedValueOnce(mockEntries);

      const result = await auditService.getAuditLog(
        { pagination: { limit: 50, offset: 100 } },
        adminUserId,
      );

      expect(result.limit).toBe(50);
      expect(result.offset).toBe(100);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 50,
          skip: 100,
        }),
      );
    });

    it('should order results by created_at descending', async () => {
      const adminUser = { id: adminUserId, role: 'ADMIN' };
      const mockEntries: unknown[] = [];

      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.auditLog.count as any).mockResolvedValueOnce(0);
      (prisma.auditLog.findMany as any).mockResolvedValueOnce(mockEntries);

      await auditService.getAuditLog({}, adminUserId);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { created_at: 'desc' },
        }),
      );
    });
  });

  describe('getUserAuditLog', () => {
    it('should allow user to view their own audit log', async () => {
      const userId = 'user-456';
      const clientUser = { id: userId, role: 'CLIENT' };
      const adminUser = { id: userId, role: 'ADMIN' };
      const mockEntries: unknown[] = [];

      (prisma.user.findUnique as any).mockResolvedValueOnce(clientUser);
      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.auditLog.count as any).mockResolvedValueOnce(0);
      (prisma.auditLog.findMany as any).mockResolvedValueOnce(mockEntries);

      const result = await auditService.getUserAuditLog(userId, userId);

      expect(result.entries).toBeDefined();
    });

    it('should deny user viewing another user\'s audit log', async () => {
      const userId = 'user-456';
      const otherUserId = 'user-789';
      const user = { id: userId, role: 'CLIENT' };

      (prisma.user.findUnique as any).mockResolvedValueOnce(user);

      await expect(auditService.getUserAuditLog(otherUserId, userId)).rejects.toThrow(
        /Access denied/,
      );
    });

    it('should allow admin to view any user\'s audit log', async () => {
      const adminId = 'admin-123';
      const userId = 'user-456';
      const adminUser = { id: adminId, role: 'ADMIN' };
      const mockEntries: unknown[] = [];

      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.user.findUnique as any).mockResolvedValueOnce(adminUser);
      (prisma.auditLog.count as any).mockResolvedValueOnce(0);
      (prisma.auditLog.findMany as any).mockResolvedValueOnce(mockEntries);

      const result = await auditService.getUserAuditLog(userId, adminId);

      expect(result.entries).toBeDefined();
    });
  });

  describe('PHI discipline', () => {
    it('should never log actual PHI content in metadata', async () => {
      const mockEntry = {
        id: 'audit-123',
        user_id: 'user-456',
        action: AuditAction.PHI_ACCESS,
        resource_type: 'IntakeRecord',
        resource_id: 'intake-789',
        ip_address: null,
        user_agent: null,
        metadata: { record_type: 'intake', version: 1 },
        created_at: new Date(),
      };

      (prisma.auditLog.create as any).mockResolvedValueOnce(mockEntry);

      const result = await auditService.logAction({
        userId: 'user-456',
        action: AuditAction.PHI_ACCESS,
        resourceType: 'IntakeRecord',
        resourceId: 'intake-789',
        metadata: { record_type: 'intake', version: 1 },
      });

      // Verify no actual health/personal data in metadata
      expect(JSON.stringify(result.metadata)).not.toMatch(/diet|allergy|medical|age|weight/i);
    });
  });

  describe('Append-only discipline', () => {
    it('should have no update method', () => {
      expect(typeof (auditService as any).update).toBe('undefined');
    });

    it('should have no delete method', () => {
      expect(typeof (auditService as any).delete).toBe('undefined');
    });

    it('should have no modify method', () => {
      expect(typeof (auditService as any).modify).toBe('undefined');
    });
  });
});
