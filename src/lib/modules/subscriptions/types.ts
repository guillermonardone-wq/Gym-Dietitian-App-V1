import type { SubscriptionPlanType, SubscriptionStatus } from '@prisma/client';

export type Feature =
  | 'guide_generation'
  | 'guide_pdf_download'
  | 'program_activation'
  | 'food_logging'
  | 'adherence_dashboard'
  | 'ai_coaching_chat'
  | 'weekly_sandra_note'
  | 'guide_regeneration'
  | 'priority_support';

export type EntitlementMap = Record<Feature, boolean>;

export interface SubscriptionWithEntitlements {
  id: string;
  userId: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  planType: SubscriptionPlanType;
  status: SubscriptionStatus;
  startedAt: Date;
  currentPeriodEnd?: Date;
  canceledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  entitlements: EntitlementMap;
}

export interface SubscriptionUpdate {
  planType?: SubscriptionPlanType;
  status?: SubscriptionStatus;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  currentPeriodEnd?: Date;
  canceledAt?: Date;
}

export interface EntitlementCheckResult {
  allowed: boolean;
  reason?: string;
}
