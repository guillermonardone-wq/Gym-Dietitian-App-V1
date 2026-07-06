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
        user_id: 'user-1',
        stripe_customer_id: null,
        stripe_subscription_id: null,
        plan_type: SubscriptionPlanType.beta_free,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      (db.subscription.create as jest.Mock).mockResolvedValue(mockSubscription);

      const result = await subscriptionService.createSubscription('user-1');

      expect(result.planType).toBe(SubscriptionPlanType.beta_free);
      expect(result.status).toBe(SubscriptionStatus.active);
      expect(result.entitlements).toBeDefined();
    });

    it('creates a subscription with specified plan type', async () => {
      const mockSubscription = {
        id: 'sub-2',
        user_id: 'user-2',
        stripe_customer_id: null,
        stripe_subscription_id: null,
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      (db.subscription.create as jest.Mock).mockResolvedValue(mockSubscription);

      const result = await subscriptionService.createSubscription('user-2', SubscriptionPlanType.premium);

      expect(result.planType).toBe(SubscriptionPlanType.premium);
    });
  });

  describe('getSubscription', () => {
    it('returns subscription with entitlements', async () => {
      const mockSubscription = {
        id: 'sub-3',
        user_id: 'user-3',
        stripe_customer_id: 'cus-123',
        stripe_subscription_id: 'sub-stripe-123',
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      (db.subscription.findUnique as jest.Mock).mockResolvedValue(mockSubscription);

      const result = await subscriptionService.getSubscription('user-3');

      expect(result).not.toBeNull();
      expect(result?.planType).toBe(SubscriptionPlanType.premium);
      expect(result?.entitlements).toBeDefined();
    });

    it('returns null when subscription not found', async () => {
      (db.subscription.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await subscriptionService.getSubscription('nonexistent-user');

      expect(result).toBeNull();
    });
  });

  describe('updateSubscription', () => {
    it('updates subscription plan type', async () => {
      const originalSubscription = {
        id: 'sub-4',
        user_id: 'user-4',
        stripe_customer_id: null,
        stripe_subscription_id: null,
        plan_type: SubscriptionPlanType.starter,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const updatedSubscription = {
        ...originalSubscription,
        plan_type: SubscriptionPlanType.premium,
        updated_at: new Date(),
      };

      (db.subscription.update as jest.Mock).mockResolvedValue(updatedSubscription);

      const result = await subscriptionService.updateSubscription('sub-4', {
        planType: SubscriptionPlanType.premium,
      });

      expect(result.planType).toBe(SubscriptionPlanType.premium);
    });

    it('updates stripe IDs', async () => {
      const updatedSubscription = {
        id: 'sub-5',
        user_id: 'user-5',
        stripe_customer_id: 'cus-new-456',
        stripe_subscription_id: 'sub-stripe-456',
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      (db.subscription.update as jest.Mock).mockResolvedValue(updatedSubscription);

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
        user_id: 'user-6',
        stripe_customer_id: null,
        stripe_subscription_id: null,
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.canceled,
        started_at: new Date(),
        current_period_end: null,
        canceled_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      };

      (db.subscription.update as jest.Mock).mockResolvedValue(canceledSubscription);

      const result = await subscriptionService.cancelSubscription('sub-6');

      expect(result.status).toBe(SubscriptionStatus.canceled);
      expect(result.canceledAt).not.toBeNull();
    });
  });

  describe('updateSubscriptionByUserId', () => {
    it('updates subscription by user ID', async () => {
      const originalSubscription = {
        id: 'sub-7',
        user_id: 'user-7',
        stripe_customer_id: null,
        stripe_subscription_id: null,
        plan_type: SubscriptionPlanType.starter,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const updatedSubscription = {
        ...originalSubscription,
        plan_type: SubscriptionPlanType.premium,
        updated_at: new Date(),
      };

      (db.subscription.findUnique as jest.Mock).mockResolvedValue(originalSubscription);
      (db.subscription.update as jest.Mock).mockResolvedValue(updatedSubscription);

      const result = await subscriptionService.updateSubscriptionByUserId('user-7', {
        planType: SubscriptionPlanType.premium,
      });

      expect(result.planType).toBe(SubscriptionPlanType.premium);
    });

    it('throws error when subscription not found', async () => {
      (db.subscription.findUnique as jest.Mock).mockResolvedValue(null);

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
        user_id: 'user-8',
        stripe_customer_id: null,
        stripe_subscription_id: null,
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const canceledSubscription = {
        ...originalSubscription,
        status: SubscriptionStatus.canceled,
        canceled_at: new Date(),
        updated_at: new Date(),
      };

      (db.subscription.findUnique as jest.Mock).mockResolvedValue(originalSubscription);
      (db.subscription.update as jest.Mock).mockResolvedValue(canceledSubscription);

      const result = await subscriptionService.cancelSubscriptionByUserId('user-8');

      expect(result.status).toBe(SubscriptionStatus.canceled);
    });
  });
});
