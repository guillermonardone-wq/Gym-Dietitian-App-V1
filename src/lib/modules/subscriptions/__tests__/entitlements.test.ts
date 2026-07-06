import { SubscriptionStatus, SubscriptionPlanType } from '@prisma/client';
import { entitlementService } from '../entitlements';

// Mock the database
jest.mock('@/lib/db', () => ({
  prisma: {
    subscription: {
      findUnique: jest.fn(),
    },
    guide: {
      count: jest.fn(),
    },
  },
}));

import { prisma as db } from '@/lib/db';

describe('EntitlementService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('checkEntitlement', () => {
    it('beta_free user can generate 1 guide', async () => {
      const userId = 'test-user-1';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-1',
        user_id: userId,
        plan_type: SubscriptionPlanType.beta_free,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      (db.guide.count as jest.Mock).mockResolvedValue(0);

      const result = await entitlementService.checkEntitlement(userId, 'guide_generation');
      expect(result.allowed).toBe(true);
    });

    it('beta_free user cannot generate more than 1 guide', async () => {
      const userId = 'test-user-2';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-2',
        user_id: userId,
        plan_type: SubscriptionPlanType.beta_free,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      (db.guide.count as jest.Mock).mockResolvedValue(1);

      const result = await entitlementService.checkEntitlement(userId, 'guide_generation');
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('reached the limit');
    });

    it('beta_free user cannot regenerate guides', async () => {
      const userId = 'test-user-3';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-3',
        user_id: userId,
        plan_type: SubscriptionPlanType.beta_free,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await entitlementService.checkEntitlement(userId, 'guide_regeneration');
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('requires');
    });

    it('starter user can generate 1 active guide', async () => {
      const userId = 'test-user-4';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-4',
        user_id: userId,
        plan_type: SubscriptionPlanType.starter,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      (db.guide.count as jest.Mock).mockResolvedValue(0);

      const result = await entitlementService.checkEntitlement(userId, 'guide_generation');
      expect(result.allowed).toBe(true);
    });

    it('premium user can regenerate unlimited', async () => {
      const userId = 'test-user-5';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-5',
        user_id: userId,
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await entitlementService.checkEntitlement(userId, 'guide_regeneration');
      expect(result.allowed).toBe(true);
    });

    it('beta_free user cannot access ai_coaching_chat', async () => {
      const userId = 'test-user-6';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-6',
        user_id: userId,
        plan_type: SubscriptionPlanType.beta_free,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await entitlementService.checkEntitlement(userId, 'ai_coaching_chat');
      expect(result.allowed).toBe(false);
    });

    it('premium user can access all features', async () => {
      const userId = 'test-user-7';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-7',
        user_id: userId,
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const features: Array<'guide_generation' | 'ai_coaching_chat' | 'guide_regeneration' | 'weekly_sandra_note' | 'priority_support' | 'guide_pdf_download' | 'program_activation' | 'food_logging' | 'adherence_dashboard'> = [
        'guide_generation',
        'guide_pdf_download',
        'program_activation',
        'food_logging',
        'adherence_dashboard',
        'ai_coaching_chat',
        'weekly_sandra_note',
        'guide_regeneration',
        'priority_support',
      ];

      for (const feature of features) {
        const result = await entitlementService.checkEntitlement(userId, feature);
        expect(result.allowed).toBe(true);
      }
    });

    it('canceled subscription blocks all features', async () => {
      const userId = 'test-user-8';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-8',
        user_id: userId,
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.canceled,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await entitlementService.checkEntitlement(userId, 'guide_generation');
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('canceled');
    });

    it('active subscription with valid plan allows features', async () => {
      const userId = 'test-user-9';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-9',
        user_id: userId,
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await entitlementService.checkEntitlement(userId, 'food_logging');
      expect(result.allowed).toBe(true);
    });

    it('no subscription blocks all features', async () => {
      const userId = 'test-user-10';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await entitlementService.checkEntitlement(userId, 'guide_generation');
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('No active subscription');
    });
  });

  describe('requireEntitlement', () => {
    it('throws error when not entitled', async () => {
      const userId = 'test-user-11';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(entitlementService.requireEntitlement(userId, 'guide_generation')).rejects.toThrow();
    });

    it('does not throw when entitled', async () => {
      const userId = 'test-user-12';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-12',
        user_id: userId,
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await expect(entitlementService.requireEntitlement(userId, 'guide_generation')).resolves.not.toThrow();
    });
  });

  describe('getEntitlements', () => {
    it('returns empty entitlements for user without subscription', async () => {
      const userId = 'test-user-13';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue(null);

      const entitlements = await entitlementService.getEntitlements(userId);

      expect(entitlements.guide_generation).toBe(false);
      expect(entitlements.ai_coaching_chat).toBe(false);
      expect(entitlements.guide_regeneration).toBe(false);
    });

    it('returns correct entitlements for beta_free user', async () => {
      const userId = 'test-user-14';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-14',
        user_id: userId,
        plan_type: SubscriptionPlanType.beta_free,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      (db.guide.count as jest.Mock).mockResolvedValue(0);

      const entitlements = await entitlementService.getEntitlements(userId);

      expect(entitlements.guide_generation).toBe(true);
      expect(entitlements.guide_pdf_download).toBe(true);
      expect(entitlements.ai_coaching_chat).toBe(false);
      expect(entitlements.guide_regeneration).toBe(false);
    });

    it('returns correct entitlements for premium user', async () => {
      const userId = 'test-user-15';

      (db.subscription.findUnique as jest.Mock).mockResolvedValue({
        id: 'sub-15',
        user_id: userId,
        plan_type: SubscriptionPlanType.premium,
        status: SubscriptionStatus.active,
        started_at: new Date(),
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: null,
        canceled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const entitlements = await entitlementService.getEntitlements(userId);

      expect(entitlements.guide_generation).toBe(true);
      expect(entitlements.ai_coaching_chat).toBe(true);
      expect(entitlements.guide_regeneration).toBe(true);
      expect(entitlements.priority_support).toBe(true);
    });
  });

  describe('getPlanFeatures', () => {
    it('returns features for beta_free plan', () => {
      const features = entitlementService.getPlanFeatures('beta_free');
      expect(features).toContain('guide_generation');
      expect(features).not.toContain('ai_coaching_chat');
    });

    it('returns features for premium plan', () => {
      const features = entitlementService.getPlanFeatures('premium');
      expect(features).toContain('guide_generation');
      expect(features).toContain('ai_coaching_chat');
      expect(features).toContain('guide_regeneration');
    });
  });
});
