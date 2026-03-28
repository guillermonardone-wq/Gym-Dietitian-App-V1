/**
 * Lifecycle State Machine Types
 */

export enum ClientLifecycleState {
  LEAD = 'lead',
  BOOKED = 'booked',
  SIGNED = 'signed',
  INTAKE_STARTED = 'intake_started',
  INTAKE_COMPLETE = 'intake_complete',
  GUIDE_DRAFT = 'guide_draft',
  GUIDE_LOCKED = 'guide_locked',
  ACTIVATED = 'activated',
  ACTIVE = 'active',
  DISENGAGED = 'disengaged',
  COMPLETED = 'completed',
}

/**
 * Represents a valid state transition
 */
export interface StateTransitionRule {
  from: ClientLifecycleState;
  to: ClientLifecycleState;
  description: string;
  automatic?: boolean;
}

/**
 * Result of a transition attempt
 */
export interface TransitionResult {
  success: boolean;
  previousState: ClientLifecycleState;
  newState: ClientLifecycleState;
  timestamp: Date;
  error?: string;
}

/**
 * Transition request parameters
 */
export interface TransitionRequest {
  userId: string;
  targetState: ClientLifecycleState;
  actorId: string;
  reason?: string;
}

/**
 * State description for UI/reporting
 */
export interface StateDescription {
  state: ClientLifecycleState;
  displayName: string;
  description: string;
  icon?: string;
}
