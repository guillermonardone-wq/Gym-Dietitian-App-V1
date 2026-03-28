/**
 * Lifecycle State Machine Tests
 */

import {
  canTransition,
  transition,
  getAvailableTransitions,
  getStateDescription,
  isValidState,
  getAllTransitionRules,
} from '../machine';
import { ClientLifecycleState } from '../types';

// Mock the db module
jest.mock('@/lib/db', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
    },
  },
}));

import { prisma } from '@/lib/db';

describe('Lifecycle State Machine', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('canTransition', () => {
    it('should allow lead → booked', () => {
      expect(canTransition(ClientLifecycleState.LEAD, ClientLifecycleState.BOOKED)).toBe(true);
    });

    it('should allow booked → signed', () => {
      expect(canTransition(ClientLifecycleState.BOOKED, ClientLifecycleState.SIGNED)).toBe(true);
    });

    it('should allow booked → lead (no-show/declined)', () => {
      expect(canTransition(ClientLifecycleState.BOOKED, ClientLifecycleState.LEAD)).toBe(true);
    });

    it('should allow signed → intake_started', () => {
      expect(canTransition(ClientLifecycleState.SIGNED, ClientLifecycleState.INTAKE_STARTED)).toBe(true);
    });

    it('should allow intake_started → intake_complete', () => {
      expect(canTransition(ClientLifecycleState.INTAKE_STARTED, ClientLifecycleState.INTAKE_COMPLETE)).toBe(true);
    });

    it('should allow intake_complete → guide_draft', () => {
      expect(canTransition(ClientLifecycleState.INTAKE_COMPLETE, ClientLifecycleState.GUIDE_DRAFT)).toBe(true);
    });

    it('should allow guide_draft → guide_locked', () => {
      expect(canTransition(ClientLifecycleState.GUIDE_DRAFT, ClientLifecycleState.GUIDE_LOCKED)).toBe(true);
    });

    it('should allow guide_draft → guide_draft (regeneration)', () => {
      expect(canTransition(ClientLifecycleState.GUIDE_DRAFT, ClientLifecycleState.GUIDE_DRAFT)).toBe(true);
    });

    it('should allow guide_locked → activated', () => {
      expect(canTransition(ClientLifecycleState.GUIDE_LOCKED, ClientLifecycleState.ACTIVATED)).toBe(true);
    });

    it('should allow activated → active', () => {
      expect(canTransition(ClientLifecycleState.ACTIVATED, ClientLifecycleState.ACTIVE)).toBe(true);
    });

    it('should allow active → completed', () => {
      expect(canTransition(ClientLifecycleState.ACTIVE, ClientLifecycleState.COMPLETED)).toBe(true);
    });

    it('should allow active → disengaged', () => {
      expect(canTransition(ClientLifecycleState.ACTIVE, ClientLifecycleState.DISENGAGED)).toBe(true);
    });

    it('should allow disengaged → active (client logs meal)', () => {
      expect(canTransition(ClientLifecycleState.DISENGAGED, ClientLifecycleState.ACTIVE)).toBe(true);
    });

    it('should allow disengaged → completed (Sandra manually closes)', () => {
      expect(canTransition(ClientLifecycleState.DISENGAGED, ClientLifecycleState.COMPLETED)).toBe(true);
    });

    it('should allow completed → intake_started (new program cycle)', () => {
      expect(canTransition(ClientLifecycleState.COMPLETED, ClientLifecycleState.INTAKE_STARTED)).toBe(true);
    });

    it('should reject invalid transition lead → active', () => {
      expect(canTransition(ClientLifecycleState.LEAD, ClientLifecycleState.ACTIVE)).toBe(false);
    });

    it('should reject invalid transition signed → booked', () => {
      expect(canTransition(ClientLifecycleState.SIGNED, ClientLifecycleState.BOOKED)).toBe(false);
    });

    it('should reject invalid transition active → lead', () => {
      expect(canTransition(ClientLifecycleState.ACTIVE, ClientLifecycleState.LEAD)).toBe(false);
    });

    it('should reject skipping states intake_started → guide_draft', () => {
      expect(canTransition(ClientLifecycleState.INTAKE_STARTED, ClientLifecycleState.GUIDE_DRAFT)).toBe(false);
    });
  });

  describe('getAvailableTransitions', () => {
    it('should return [booked] for lead state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.LEAD);
      expect(transitions).toEqual([ClientLifecycleState.BOOKED]);
    });

    it('should return [signed, lead] for booked state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.BOOKED);
      expect(transitions).toContain(ClientLifecycleState.SIGNED);
      expect(transitions).toContain(ClientLifecycleState.LEAD);
      expect(transitions).toHaveLength(2);
    });

    it('should return [intake_started] for signed state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.SIGNED);
      expect(transitions).toEqual([ClientLifecycleState.INTAKE_STARTED]);
    });

    it('should return [intake_complete] for intake_started state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.INTAKE_STARTED);
      expect(transitions).toEqual([ClientLifecycleState.INTAKE_COMPLETE]);
    });

    it('should return [guide_draft] for intake_complete state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.INTAKE_COMPLETE);
      expect(transitions).toEqual([ClientLifecycleState.GUIDE_DRAFT]);
    });

    it('should return [guide_locked, guide_draft] for guide_draft state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.GUIDE_DRAFT);
      expect(transitions).toContain(ClientLifecycleState.GUIDE_LOCKED);
      expect(transitions).toContain(ClientLifecycleState.GUIDE_DRAFT);
      expect(transitions).toHaveLength(2);
    });

    it('should return [activated] for guide_locked state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.GUIDE_LOCKED);
      expect(transitions).toEqual([ClientLifecycleState.ACTIVATED]);
    });

    it('should return [active] for activated state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.ACTIVATED);
      expect(transitions).toEqual([ClientLifecycleState.ACTIVE]);
    });

    it('should return [completed, disengaged] for active state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.ACTIVE);
      expect(transitions).toContain(ClientLifecycleState.COMPLETED);
      expect(transitions).toContain(ClientLifecycleState.DISENGAGED);
      expect(transitions).toHaveLength(2);
    });

    it('should return [active, completed] for disengaged state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.DISENGAGED);
      expect(transitions).toContain(ClientLifecycleState.ACTIVE);
      expect(transitions).toContain(ClientLifecycleState.COMPLETED);
      expect(transitions).toHaveLength(2);
    });

    it('should return [intake_started] for completed state', () => {
      const transitions = getAvailableTransitions(ClientLifecycleState.COMPLETED);
      expect(transitions).toEqual([ClientLifecycleState.INTAKE_STARTED]);
    });
  });

  describe('transition', () => {
    const userId = 'user-123';
    const actorId = 'actor-456';

    it('should successfully transition from lead to booked', async () => {
      const mockUser = {
        id: userId,
        client_lifecycle_state: ClientLifecycleState.LEAD,
      };

      (prisma.user.findUnique as any).mockResolvedValueOnce(mockUser);
      (prisma.user.update as any).mockResolvedValueOnce({
        ...mockUser,
        client_lifecycle_state: ClientLifecycleState.BOOKED,
      });
      (prisma.auditLog.create as any).mockResolvedValueOnce({});

      const result = await transition(userId, ClientLifecycleState.BOOKED, actorId);

      expect(result.success).toBe(true);
      expect(result.previousState).toBe(ClientLifecycleState.LEAD);
      expect(result.newState).toBe(ClientLifecycleState.BOOKED);
      expect(result.timestamp).toBeInstanceOf(Date);
    });

    it('should throw error for invalid transition', async () => {
      const mockUser = {
        id: userId,
        client_lifecycle_state: ClientLifecycleState.LEAD,
      };

      (prisma.user.findUnique as any).mockResolvedValueOnce(mockUser);

      await expect(transition(userId, ClientLifecycleState.ACTIVE, actorId)).rejects.toThrow(
        /Invalid transition/,
      );
    });

    it('should throw error if user not found', async () => {
      (prisma.user.findUnique as any).mockResolvedValueOnce(null);

      await expect(transition(userId, ClientLifecycleState.BOOKED, actorId)).rejects.toThrow(
        /not found/,
      );
    });

    it('should throw error if user has no current state', async () => {
      const mockUser = {
        id: userId,
        client_lifecycle_state: null,
      };

      (prisma.user.findUnique as any).mockResolvedValueOnce(mockUser);

      await expect(transition(userId, ClientLifecycleState.BOOKED, actorId)).rejects.toThrow(
        /no current lifecycle state/,
      );
    });

    it('should create audit log entry on successful transition', async () => {
      const mockUser = {
        id: userId,
        client_lifecycle_state: ClientLifecycleState.LEAD,
      };

      (prisma.user.findUnique as any).mockResolvedValueOnce(mockUser);
      (prisma.user.update as any).mockResolvedValueOnce({
        ...mockUser,
        client_lifecycle_state: ClientLifecycleState.BOOKED,
      });
      (prisma.auditLog.create as any).mockResolvedValueOnce({});

      await transition(userId, ClientLifecycleState.BOOKED, actorId, 'Consultation scheduled');

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          user_id: actorId,
          action: 'LIFECYCLE_TRANSITION',
          resource_type: 'User',
          resource_id: userId,
          metadata: {
            from_state: ClientLifecycleState.LEAD,
            to_state: ClientLifecycleState.BOOKED,
            reason: 'Consultation scheduled',
            target_user_id: userId,
          },
        },
      });
    });

    it('should allow guide_draft regeneration', async () => {
      const mockUser = {
        id: userId,
        client_lifecycle_state: ClientLifecycleState.GUIDE_DRAFT,
      };

      (prisma.user.findUnique as any).mockResolvedValueOnce(mockUser);
      (prisma.user.update as any).mockResolvedValueOnce(mockUser);
      (prisma.auditLog.create as any).mockResolvedValueOnce({});

      const result = await transition(userId, ClientLifecycleState.GUIDE_DRAFT, actorId);

      expect(result.success).toBe(true);
      expect(result.previousState).toBe(ClientLifecycleState.GUIDE_DRAFT);
      expect(result.newState).toBe(ClientLifecycleState.GUIDE_DRAFT);
    });
  });

  describe('getStateDescription', () => {
    it('should return description for lead state', () => {
      const desc = getStateDescription(ClientLifecycleState.LEAD);
      expect(desc.displayName).toBe('Lead');
      expect(desc.description).toBeTruthy();
    });

    it('should return description for all valid states', () => {
      Object.values(ClientLifecycleState).forEach((state) => {
        const desc = getStateDescription(state);
        expect(desc.state).toBe(state);
        expect(desc.displayName).toBeTruthy();
        expect(desc.description).toBeTruthy();
      });
    });
  });

  describe('isValidState', () => {
    it('should return true for valid states', () => {
      expect(isValidState(ClientLifecycleState.LEAD)).toBe(true);
      expect(isValidState(ClientLifecycleState.ACTIVE)).toBe(true);
      expect(isValidState(ClientLifecycleState.COMPLETED)).toBe(true);
    });

    it('should return false for invalid states', () => {
      expect(isValidState('invalid_state')).toBe(false);
      expect(isValidState('LEAD')).toBe(false);
      expect(isValidState(null)).toBe(false);
      expect(isValidState(undefined)).toBe(false);
    });
  });

  describe('getAllTransitionRules', () => {
    it('should return all valid transition rules', () => {
      const rules = getAllTransitionRules();
      expect(rules.length).toBeGreaterThan(0);

      // Verify specific rules exist
      const leadToBooked = rules.find((r) => r.from === ClientLifecycleState.LEAD && r.to === ClientLifecycleState.BOOKED);
      expect(leadToBooked).toBeTruthy();

      const graftRegen = rules.find((r) => r.from === ClientLifecycleState.GUIDE_DRAFT && r.to === ClientLifecycleState.GUIDE_DRAFT);
      expect(graftRegen).toBeTruthy();
    });
  });
});
