/**
 * Client Lifecycle State Machine
 * Implements a deterministic FSM for managing client progression through the onboarding
 * and engagement lifecycle.
 */

import { prisma } from '@/lib/db';
import { ClientLifecycleState, TransitionResult, StateDescription } from './types';

/**
 * Define all valid state transitions
 * Format: currentState -> [allowed next states]
 */
const VALID_TRANSITIONS: Record<ClientLifecycleState, ClientLifecycleState[]> = {
  [ClientLifecycleState.LEAD]: [ClientLifecycleState.BOOKED],
  [ClientLifecycleState.BOOKED]: [ClientLifecycleState.SIGNED, ClientLifecycleState.LEAD],
  [ClientLifecycleState.SIGNED]: [ClientLifecycleState.INTAKE_STARTED],
  [ClientLifecycleState.INTAKE_STARTED]: [ClientLifecycleState.INTAKE_COMPLETE],
  [ClientLifecycleState.INTAKE_COMPLETE]: [ClientLifecycleState.GUIDE_DRAFT],
  [ClientLifecycleState.GUIDE_DRAFT]: [
    ClientLifecycleState.GUIDE_LOCKED,
    ClientLifecycleState.GUIDE_DRAFT, // regeneration
  ],
  [ClientLifecycleState.GUIDE_LOCKED]: [ClientLifecycleState.ACTIVATED],
  [ClientLifecycleState.ACTIVATED]: [ClientLifecycleState.ACTIVE],
  [ClientLifecycleState.ACTIVE]: [ClientLifecycleState.COMPLETED, ClientLifecycleState.DISENGAGED],
  [ClientLifecycleState.DISENGAGED]: [ClientLifecycleState.ACTIVE, ClientLifecycleState.COMPLETED],
  [ClientLifecycleState.COMPLETED]: [ClientLifecycleState.INTAKE_STARTED], // new program cycle
};

/**
 * Human-readable descriptions for each state
 */
const STATE_DESCRIPTIONS: Record<ClientLifecycleState, StateDescription> = {
  [ClientLifecycleState.LEAD]: {
    state: ClientLifecycleState.LEAD,
    displayName: 'Lead',
    description: 'Initial prospect, not yet scheduled',
  },
  [ClientLifecycleState.BOOKED]: {
    state: ClientLifecycleState.BOOKED,
    displayName: 'Booked',
    description: 'Consultation scheduled',
  },
  [ClientLifecycleState.SIGNED]: {
    state: ClientLifecycleState.SIGNED,
    displayName: 'Signed',
    description: 'Agreement signed, waiting to start intake',
  },
  [ClientLifecycleState.INTAKE_STARTED]: {
    state: ClientLifecycleState.INTAKE_STARTED,
    displayName: 'Intake Started',
    description: 'Currently completing intake questionnaire',
  },
  [ClientLifecycleState.INTAKE_COMPLETE]: {
    state: ClientLifecycleState.INTAKE_COMPLETE,
    displayName: 'Intake Complete',
    description: 'Intake submitted, classification pending',
  },
  [ClientLifecycleState.GUIDE_DRAFT]: {
    state: ClientLifecycleState.GUIDE_DRAFT,
    displayName: 'Guide Draft',
    description: 'Personalized guide being generated',
  },
  [ClientLifecycleState.GUIDE_LOCKED]: {
    state: ClientLifecycleState.GUIDE_LOCKED,
    displayName: 'Guide Locked',
    description: 'Guide finalized and locked',
  },
  [ClientLifecycleState.ACTIVATED]: {
    state: ClientLifecycleState.ACTIVATED,
    displayName: 'Activated',
    description: 'Program activated, meal schedules created',
  },
  [ClientLifecycleState.ACTIVE]: {
    state: ClientLifecycleState.ACTIVE,
    displayName: 'Active',
    description: 'Client is actively logging meals and following program',
  },
  [ClientLifecycleState.DISENGAGED]: {
    state: ClientLifecycleState.DISENGAGED,
    displayName: 'Disengaged',
    description: 'No meal logs in recent period, client may have paused',
  },
  [ClientLifecycleState.COMPLETED]: {
    state: ClientLifecycleState.COMPLETED,
    displayName: 'Completed',
    description: 'Program completed or client has ended engagement',
  },
};

/**
 * Check if a transition from one state to another is valid
 */
export function canTransition(currentState: ClientLifecycleState, targetState: ClientLifecycleState): boolean {
  const allowedTransitions = VALID_TRANSITIONS[currentState];
  if (!allowedTransitions) {
    return false;
  }
  return allowedTransitions.includes(targetState);
}

/**
 * Perform a state transition
 * - Validates transition is legal
 * - Updates user record
 * - Creates audit log entry
 * - Emits relevant event
 *
 * @throws Error if transition is invalid
 */
export async function transition(
  userId: string,
  targetState: ClientLifecycleState,
  actorId: string,
  reason?: string,
): Promise<TransitionResult> {
  // Fetch current user state
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error(`User ${userId} not found`);
  }

  // Prisma's generated enum and the local FSM enum share the same string values
  const currentState = user.client_lifecycle_state as ClientLifecycleState | null;
  if (!currentState) {
    throw new Error(`User ${userId} has no current lifecycle state`);
  }

  // Validate transition
  if (!canTransition(currentState, targetState)) {
    throw new Error(
      `Invalid transition from ${currentState} to ${targetState}. Allowed transitions: ${VALID_TRANSITIONS[currentState]?.join(', ') || 'none'}`,
    );
  }

  // Update user state
  await prisma.user.update({
    where: { id: userId },
    data: {
      client_lifecycle_state: targetState,
    },
  });

  // Create audit log entry
  await prisma.auditLog.create({
    data: {
      user_id: actorId, // Who performed the action
      action: 'LIFECYCLE_TRANSITION',
      resource_type: 'User',
      resource_id: userId,
      metadata: {
        from_state: currentState,
        to_state: targetState,
        reason: reason || null,
        target_user_id: userId,
      },
    },
  });

  const result: TransitionResult = {
    success: true,
    previousState: currentState,
    newState: targetState,
    timestamp: new Date(),
  };

  // Emit event (in real implementation, would use event emitter)
  // The event emitter would be called here to notify subscribers
  // For now, this is a placeholder for the event emission

  return result;
}

/**
 * Get all valid next states from the current state
 */
export function getAvailableTransitions(currentState: ClientLifecycleState): ClientLifecycleState[] {
  return VALID_TRANSITIONS[currentState] || [];
}

/**
 * Get human-readable description for a state
 */
export function getStateDescription(state: ClientLifecycleState): StateDescription {
  return STATE_DESCRIPTIONS[state] || {
    state,
    displayName: 'Unknown',
    description: 'Unknown state',
  };
}

/**
 * Get all valid transition rules for display/documentation
 */
export function getAllTransitionRules() {
  const rules = [];
  for (const [fromState, toStates] of Object.entries(VALID_TRANSITIONS)) {
    for (const toState of toStates) {
      rules.push({
        from: fromState,
        to: toState,
      });
    }
  }
  return rules;
}

/**
 * Validate that a state is a valid ClientLifecycleState
 */
export function isValidState(state: any): state is ClientLifecycleState {
  return Object.values(ClientLifecycleState).includes(state);
}
