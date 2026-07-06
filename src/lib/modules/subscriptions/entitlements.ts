import { GuideStatus, SubscriptionStatus } from '@prisma/client';
import { prisma as db } from '@/lib/db';
import type { Feature, EntitlementMap, EntitlementCheckResult } from './types';

/**
 * Feature entitlements matrix by subscription plan
 * Defines what features are available to each subscription plan type
 */
const FEATURE_MATRIX: Record<string, Set<Feature>> = {
  beta_free: new Set<Feature>([
    'guide_generation',
    'guide_pdf_download',
    'program_activation',
    'food_logging',
    'adherence_dashboard',
  ]),
  starter: new Set<Feature>([
    'guide_generation',
    'guide_pdf_download',
    'program_activation',
    'food_logging',
    'adherence_dashboard',
  ]),
  premium: new Set<Feature>([
    'guide_generation',
    'guide_pdf_download',
    'program_activation',
    'food_logging',
    'adherence_dashboard',
    'ai_coaching_chat',
    'weekly_sandra_note',
    'guide_regeneration',
    'priority_support',
  ]),
  custom: new Set<Feature>([
    'guide_generation',
    'guide_pdf_download',
    'program_activation',
    'food_logging',
    'adherence_dashboard',
    'ai_coaching_chat',
    'weekly_sandra_note',
    'guide_regeneration',
    'priority_support',
  ]),
};

/**
 * Special rules for features with plan limits
 * For example, beta_free can only generate 1 guide
 */
interface FeatureLimit {
  feature: Feature;
  planType: string;
  limit: number;
  counter: (userId: string) => Promise<number>;
}

const FEATURE_LIMITS: FeatureLimit[] = [
  {
    feature: 'guide_generation',
    planType: 'beta_free',
    limit: 1,
    counter: async (userId: string) => {
      const count = await db.guide.count({
        where: { user_id: userId },
      });
      return count;
    },
  },
  {
    feature: 'guide_generation',
    planType: 'starter',
    limit: 1,
    counter: async (userId: string) => {
      const count = await db.guide.count({
        where: {
          user_id: userId,
          status: { not: GuideStatus.archived },
        },
      });
      return count;
    },
  },
];

export class EntitlementService {
  /**
   * Checks if a user has access to a feature
   * Returns result with allowed flag and optional reason
   */
  async checkEntitlement(userId: string, feature: Feature): Promise<EntitlementCheckResult> {
    // Get user's subscription
    const subscription = await db.subscription.findUnique({
      where: { user_id: userId },
    });

    if (!subscription) {
      return {
        allowed: false,
        reason: 'No active subscription found',
      };
    }

    // Check if subscription is active
    if (subscription.status === SubscriptionStatus.canceled) {
      return {
        allowed: false,
        reason: 'Subscription has been canceled',
      };
    }

    // Check if feature is in the plan
    const planFeatures = FEATURE_MATRIX[subscription.plan_type];
    if (!planFeatures || !planFeatures.has(feature)) {
      return {
        allowed: false,
        reason: `This feature requires a ${subscription.plan_type} subscription or higher`,
      };
    }

    // Check feature limits
    const limit = FEATURE_LIMITS.find(
      (fl) => fl.feature === feature && fl.planType === subscription.plan_type
    );

    if (limit) {
      const current = await limit.counter(userId);
      if (current >= limit.limit) {
        return {
          allowed: false,
          reason: `You have reached the limit of ${limit.limit} for this feature on your plan`,
        };
      }
    }

    return { allowed: true };
  }

  /**
   * Checks entitlement and throws error if not allowed
   * Use in API endpoints that require authorization
   */
  async requireEntitlement(userId: string, feature: Feature): Promise<void> {
    const result = await this.checkEntitlement(userId, feature);
    if (!result.allowed) {
      const error = new Error(result.reason || 'Access denied');
      (error as any).statusCode = 403;
      throw error;
    }
  }

  /**
   * Returns full entitlement map for a user
   * Used for UI display of available features
   */
  async getEntitlements(userId: string): Promise<EntitlementMap> {
    const subscription = await db.subscription.findUnique({
      where: { user_id: userId },
    });

    const entitlements: EntitlementMap = {
      guide_generation: false,
      guide_pdf_download: false,
      program_activation: false,
      food_logging: false,
      adherence_dashboard: false,
      ai_coaching_chat: false,
      weekly_sandra_note: false,
      guide_regeneration: false,
      priority_support: false,
    };

    if (!subscription || subscription.status === SubscriptionStatus.canceled) {
      return entitlements;
    }

    // Get all features for this plan
    const planFeatures = FEATURE_MATRIX[subscription.plan_type] || new Set<Feature>();

    // Check each feature including limits
    for (const feature of Object.keys(entitlements) as Feature[]) {
      if (!planFeatures.has(feature)) {
        entitlements[feature] = false;
        continue;
      }

      // Check feature limits
      const limit = FEATURE_LIMITS.find(
        (fl) => fl.feature === feature && fl.planType === subscription.plan_type
      );

      if (limit) {
        const current = await limit.counter(userId);
        entitlements[feature] = current < limit.limit;
      } else {
        entitlements[feature] = true;
      }
    }

    return entitlements;
  }

  /**
   * Gets the active feature set for a plan type
   * Useful for admin/diagnostic purposes
   */
  getPlanFeatures(planType: string): Feature[] {
    const features = FEATURE_MATRIX[planType];
    return features ? Array.from(features) : [];
  }
}

export const entitlementService = new EntitlementService();
