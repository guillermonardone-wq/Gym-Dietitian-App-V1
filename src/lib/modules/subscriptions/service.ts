import { Prisma, SubscriptionPlanType, SubscriptionStatus } from '@prisma/client';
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
        user_id: userId,
        plan_type: planType,
        status: SubscriptionStatus.active,
        started_at: new Date(),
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
      where: { user_id: userId },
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
      data: this.toUpdateData(updates),
    });

    const entitlements = await entitlementService.getEntitlements(subscription.user_id);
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
        canceled_at: new Date(),
      },
    });

    const entitlements = await entitlementService.getEntitlements(subscription.user_id);
    return this.formatSubscription(subscription, entitlements);
  }

  /**
   * Updates subscription by user ID instead of subscription ID
   * Convenience method for common operations
   */
  async updateSubscriptionByUserId(userId: string, updates: SubscriptionUpdate): Promise<SubscriptionWithEntitlements> {
    const subscription = await db.subscription.findUnique({
      where: { user_id: userId },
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
      where: { user_id: userId },
    });

    if (!subscription) {
      throw new Error(`No subscription found for user: ${userId}`);
    }

    return this.cancelSubscription(subscription.id);
  }

  /**
   * Maps the public camelCase update shape onto snake_case columns
   */
  private toUpdateData(updates: SubscriptionUpdate): Prisma.SubscriptionUpdateInput {
    return {
      ...(updates.planType !== undefined && { plan_type: updates.planType }),
      ...(updates.status !== undefined && { status: updates.status }),
      ...(updates.stripeCustomerId !== undefined && {
        stripe_customer_id: updates.stripeCustomerId,
      }),
      ...(updates.stripeSubscriptionId !== undefined && {
        stripe_subscription_id: updates.stripeSubscriptionId,
      }),
      ...(updates.currentPeriodEnd !== undefined && {
        current_period_end: updates.currentPeriodEnd,
      }),
      ...(updates.canceledAt !== undefined && { canceled_at: updates.canceledAt }),
    };
  }

  /**
   * Helper to format subscription with entitlements
   */
  private formatSubscription(subscription: any, entitlements: any): SubscriptionWithEntitlements {
    return {
      id: subscription.id,
      userId: subscription.user_id,
      stripeCustomerId: subscription.stripe_customer_id ?? undefined,
      stripeSubscriptionId: subscription.stripe_subscription_id ?? undefined,
      planType: subscription.plan_type,
      status: subscription.status,
      startedAt: subscription.started_at,
      currentPeriodEnd: subscription.current_period_end ?? undefined,
      canceledAt: subscription.canceled_at ?? undefined,
      createdAt: subscription.created_at,
      updatedAt: subscription.updated_at,
      entitlements,
    };
  }
}

export const subscriptionService = new SubscriptionService();
