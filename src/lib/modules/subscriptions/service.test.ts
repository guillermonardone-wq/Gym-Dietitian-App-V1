import { SubscriptionStatus, SubscriptionPlanType } from '@prisma/client';
import { subscriptionService } from './service';

// Mock the database
jest.mock('@/lib/db', () => ({
  prisma: {
    subscription: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    guide: {
      count: jest.fn(),
    },
  },
}));

// Mock entitlement service
jest.mock('./entitlements', () => ({
  entitlementService: {
    getEntitlements: jest.fn(() => Promise.resolve({
      guide_generation: true,
      guide_pdf_download: true,
      program_activation: true,
      food_logging: true,
      adherence_dashboard: true,
      ai_coaching_chat: false,
      weekly_sandra_note: false,
      guide_regeneration: false,
      priority_support: false,
    })),
  },
}));

import { prisma as db } from '@/lib/db';

describe('SubscriptionService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createSubscription', () => {
    it('creates a subscription with beta_free default', async () => {
      const mockSubscription = {
        id: 'sub-1',
        userId: 'user-1',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        planType: SubscriptionPlanType.beta_free,
        status: SubscriptionStatus.active,
        startedAt: new Date(),
        currentPeriodEnd: null,
        canceledAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (db.subscription.create).mockResolvedValue(mockSubscription as jest.Mock);

      const result = await subscriptionService.createSubscription('user-1');

      expect(result.planType).toBe(SubscriptionPlanType.beta_free);
      expect(result.status).toBe(SubscriptionStatus.active);
      expect(result.entitlements).toBeDefined();
    });

    it('creates a subscription with specified plan type', async () => {
      const mockSubscription = {
        id: 'sub-2',
        userId: 'user-2',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        planType: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        startedAt: new Date(),
        currentPeriodEnd: null,
        canceledAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (db.subscription.create).mockResolvedValue(mockSubscription as jest.Mock);

      const result = await subscriptionService.createSubscription('user-2', SubscriptionPlanType.premium);

      expect(result.planType).toBe(SubscriptionPlanType.premium);
    });
  });

  describe('getSubscription', () => {
    it('returns subscription with entitlements', async () => {
      const mockSubscription = {
        id: 'sub-3',
        userId: 'user-3',
        stripeCustomerId: 'cus-123',
        stripeSubscriptionId: 'sub-stripe-123',
        planType: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        startedAt: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        canceledAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (db.subscription.findUnique).mockResolvedValue(mockSubscription as jest.Mock);

      const result = await subscriptionService.getSubscription('user-3');

      expect(result).not.toBeNull();
      expect(result?.planType).toBe(SubscriptionPlanType.premium);
      expect(result?.entitlements).toBeDefined();
    });

    it('returns null when subscription not found', async () => {
      (db.subscription.findUnique).mockResolvedValue(null as jest.Mock);

      const result = await subscriptionService.getSubscription('nonexistent-user');

      expect(result).toBeNull();
    });
  });

  describe('updateSubscription', () => {
    it('updates subscription plan type', async () => {
      const originalSubscription = {
        id: 'sub-4',
        userId: 'user-4',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        planType: SubscriptionPlanType.starter,
        status: SubscriptionStatus.active,
        startedAt: new Date(),
        currentPeriodEnd: null,
        canceledAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const updatedSubscription = {
        ...originalSubscription,
        planType: SubscriptionPlanType.premium,
        updatedAt: new Date(),
      };

      (db.subscription.update).mockResolvedValue(updatedSubscription as jest.Mock);

      const result = await subscriptionService.updateSubscription('sub-4', {
        planType: SubscriptionPlanType.premium,
      });

      expect(result.planType).toBe(SubscriptionPlanType.premium);
    });

    it('updates stripe IDs', async () => {
      const updatedSubscription = {
        id: 'sub-5',
        userId: 'user-5',
        stripeCustomerId: 'cus-new-456',
        stripeSubscriptionId: 'sub-stripe-456',
        planType: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        startedAt: new Date(),
        currentPeriodEnd: null,
        canceledAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (db.subscription.update).mockResolvedValue(updatedSubscription as jest.Mock);

      const result = await subscriptionService.updateSubscription('sub-5', {
        stripeCustomerId: 'cus-new-456',
        stripeSubscriptionId: 'sub-stripe-456',
      });

      expect(result.stripeCustomerId).toBe('cus-new-456');
      expect(result.stripeSubscriptionId).toBe('sub-stripe-456');
    });
  });

  describe('cancelSubscription', () => {
    it('sets canceled status and timestamp', async () => {
      const canceledSubscription = {
        id: 'sub-6',
        userId: 'user-6',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        planType: SubscriptionPlanType.premium,
        status: SubscriptionStatus.canceled,
        startedAt: new Date(),
        currentPeriodEnd: null,
        canceledAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (db.subscription.update).mockResolvedValue(canceledSubscription as jest.Mock);

      const result = await subscriptionService.cancelSubscription('sub-6');

      expect(result.status).toBe(SubscriptionStatus.canceled);
      expect(result.canceledAt).not.toBeNull();
    });
  });

  describe('updateSubscriptionByUserId', () => {
    it('updates subscription by user ID', async () => {
      const originalSubscription = {
        id: 'sub-7',
        userId: 'user-7',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        planType: SubscriptionPlanType.starter,
        status: SubscriptionStatus.active,
        startedAt: new Date(),
        currentPeriodEnd: null,
        canceledAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const updatedSubscription = {
        ...originalSubscription,
        planType: SubscriptionPlanType.premium,
        updatedAt: new Date(),
      };

      (db.subscription.findUnique).mockResolvedValue(originalSubscription as jest.Mock);
      (db.subscription.update).mockResolvedValue(updatedSubscription as jest.Mock);

      const result = await subscriptionService.updateSubscriptionByUserId('user-7', {
        planType: SubscriptionPlanType.premium,
      });

      expect(result.planType).toBe(SubscriptionPlanType.premium);
    });

    it('throws error when subscription not found', async () => {
      (db.subscription.findUnique).mockResolvedValue(null as jest.Mock);

      await expect(
        subscriptionService.updateSubscriptionByUserId('nonexistent-user', {
          planType: SubscriptionPlanType.premium,
        })
      ).rejects.toThrow('No subscription found');
    });
  });

  describe('cancelSubscriptionByUserId', () => {
    it('cancels subscription by user ID', async () => {
      const originalSubscription = {
        id: 'sub-8',
        userId: 'user-8',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        planType: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        startedAt: new Date(),
        currentPeriodEnd: null,
        canceledAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const canceledSubscription = {
        ...originalSubscription,
        status: SubscriptionStatus.canceled,
        canceledAt: new Date(),
        updatedAt: new Date(),
      };

      (db.subscription.findUnique).mockResolvedValue(originalSubscription as jest.Mock);
      (db.subscription.update).mockResolvedValue(canceledSubscription as jest.Mock);

      const result = await subscriptionService.cancelSubscriptionByUserId('user-8');

      expect(result.status).toBe(SubscriptionStatus.canceled);
    });
  });
});
