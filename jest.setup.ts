import { jest } from '@jest/globals';

// @testing-library/jest-dom is optional
try {
  require('@testing-library/jest-dom');
} catch {
  // Not installed
}

// Mock @prisma/client exports that may not be available in tests
jest.mock('@prisma/client', () => ({
  GuideStatus: {
    draft: 'draft',
    locked: 'locked',
    archived: 'archived',
  },
  ClassificationType: {
    STANDARD_BODY_RECOMP: 'STANDARD_BODY_RECOMP',
    ADVANCED_CARB_CYCLING: 'ADVANCED_CARB_CYCLING',
    CLINICAL_ANTI_INFLAMMATORY: 'CLINICAL_ANTI_INFLAMMATORY',
    RECOMP_ON_PROTOCOL: 'RECOMP_ON_PROTOCOL',
  },
  SubscriptionPlanType: {
    beta_free: 'beta_free',
    starter: 'starter',
    premium: 'premium',
    custom: 'custom',
  },
  SubscriptionStatus: {
    active: 'active',
    inactive: 'inactive',
    pending: 'pending',
    canceled: 'canceled',
    expired: 'expired',
  },
}), { virtual: true });
