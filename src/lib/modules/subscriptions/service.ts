import { SubscriptionPlanType, SubscriptionStatus } from '@prisma/client';
import { prisma as db } from '@/lib/db';
import { entitlementService } from './entitlements';
import type { SubscriptionUpdate, SubscriptionWithEntitlements } from './types';

export class SubscriptionService {
  /**
   * Creates a new subscription for a user
   * Beta users get beta_free plan
   */
  async createSubscription(userId: string, planType: SubscriptionPlanType = SubscriptionPlanType.beta_free): Promise<SubscriptionWithEntitlements> {
    const subscription = await db.subscription.create({
      data: {
        userId,
        planType,
        status: SubscriptionStatus.active,
        startedAt: new Date(),
      },
    });

    const entitlements = await entitlementService.getEntitlements(userId);

    return this.formatSubscription(subscription, entitlements);
  }

  /**
   * Retrieves a user's current subscription
   */
  async getSubscription(userId: string): Promise<SubscriptionWithEntitlements | null> {
    const subscription = await db.subscription.findUnique({
      where: { userId },
    });

    if (!subscription) return null;

    const entitlements = await entitlementService.getEntitlements(userId);
    return this.formatSubscription(subscription, entitlements);
  }

  /**
   * Updates a subscription with new values
   */
  async updateSubscription(subscriptionId: string, updates: SubscriptionUpdate): Promise<SubscriptionWithEntitlements> {
    const subscription = await db.subscription.update({
      where: { id: subscriptionId },
      data: {
        ...updates,
        updatedAt: new Date(),
      },
    });

    const entitlements = await entitlementService.getEntitlements(subscription.userId);
    return this.formatSubscription(subscription, entitlements);
  }

  /**
   * Cancels a subscription
   */
  async cancelSubscription(subscriptionId: string): Promise<SubscriptionWithEntitlements> {
    const subscription = await db.subscription.update({
      where: { id: subscriptionId },
      data: {
        status: SubscriptionStatus.canceled,
        canceledAt: new Date(),
        updatedAt: new Date(),
      },
    });

    const entitlements = await entitlementService.getEntitlements(subscription.userId);
    return this.formatSubscription(subscription, entitlements);
  }

  /**
   * Updates subscription by user ID instead of subscription ID
   * Convenience method for common operations
   */
  async updateSubscriptionByUserId(userId: string, updates: SubscriptionUpdate): Promise<SubscriptionWithEntitlements> {
    const subscription = await db.subscription.findUnique({
      where: { userId },
    });

    if (!subscription) {
      throw new Error(`No subscription found for user: ${userId}`);
    }

    return this.updateSubscription(subscription.id, updates);
  }

  /**
   * Cancels subscription by user ID
   */
  async cancelSubscriptionByUserId(userId: string): Promise<SubscriptionWithEntitlements> {
    const subscription = await db.subscription.findUnique({
      where: { userId },
    });

    if (!subscription) {
      throw new Error(`No subscription found for user: ${userId}`);
    }

    return this.cancelSubscription(subscription.id);
  }

  /**
   * Helper to format subscription with entitlements
   */
  private formatSubscription(subscription: any, entitlements: any): SubscriptionWithEntitlements {
    return {
      id: subscription.id,
      userId: subscription.userId,
      stripeCustomerId: subscription.stripeCustomerId ?? undefined,
      stripeSubscriptionId: subscription.stripeSubscriptionId ?? undefined,
      planType: subscription.planType,
      status: subscription.status,
      startedAt: subscription.startedAt,
      currentPeriodEnd: subscription.currentPeriodEnd ?? undefined,
      canceledAt: subscription.canceledAt ?? undefined,
      createdAt: subscription.createdAt,
      updatedAt: subscription.updatedAt,
      entitlements,
    };
  }
}

export const subscriptionService = new SubscriptionService();
