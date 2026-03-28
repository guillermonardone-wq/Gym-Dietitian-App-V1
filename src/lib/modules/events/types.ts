/**
 * Event System Types
 */

export enum EventType {
  MEAL_LOGGED = 'meal_logged',
  GUIDE_GENERATED = 'guide_generated',
  GUIDE_LOCKED = 'guide_locked',
  PROGRAM_ACTIVATED = 'program_activated',
  DAILY_COMPLETED = 'daily_completed',
  INTAKE_SUBMITTED = 'intake_submitted',
}

/**
 * Base domain event structure
 */
export interface DomainEvent {
  event_id: string; // UUID
  event_type: EventType;
  timestamp: string; // ISO 8601 UTC
  actor_id: string; // UUID
  entity_id: string; // UUID
  payload: EventPayload;
  version: number; // default 1
}

/**
 * Union type for event payloads
 */
export type EventPayload =
  | MealLoggedPayload
  | GuideGeneratedPayload
  | GuideLockedPayload
  | ProgramActivatedPayload
  | DailyCompletedPayload
  | IntakeSubmittedPayload;

/**
 * Payload for meal_logged event
 */
export interface MealLoggedPayload {
  user_id: string;
  activation_id: string;
  meal_schedule_id?: string;
  log_type: string;
  actual_protein_g?: number;
  actual_carbs_g?: number;
  actual_fat_g?: number;
  actual_calories?: number;
}

/**
 * Payload for guide_generated event
 */
export interface GuideGeneratedPayload {
  user_id: string;
  guide_id: string;
  intake_record_id: string;
  classification: string;
  generation_duration_ms: number;
  model_version?: string;
  total_tokens?: number;
}

/**
 * Payload for guide_locked event
 */
export interface GuideLockedPayload {
  user_id: string;
  guide_id: string;
  locked_by: string;
  locked_at: string; // ISO 8601
}

/**
 * Payload for program_activated event
 */
export interface ProgramActivatedPayload {
  user_id: string;
  guide_id: string;
  activation_id: string;
  start_date: string;
  timezone: string;
  wake_time: string;
  sleep_time: string;
  training_time?: string;
}

/**
 * Payload for daily_completed event
 */
export interface DailyCompletedPayload {
  user_id: string;
  activation_id: string;
  date: string;
  meals_logged: number;
  meals_on_plan: number;
  adherence_score?: number;
}

/**
 * Payload for intake_submitted event
 */
export interface IntakeSubmittedPayload {
  user_id: string;
  intake_record_id: string;
  version: number;
  classification?: string;
}

/**
 * Subscriber function signature
 */
export type SubscriberFn = (event: DomainEvent) => Promise<void>;

/**
 * Subscription registration
 */
export interface EventSubscription {
  eventType: EventType;
  subscriberName: string;
  handler: SubscriberFn;
}

/**
 * Event processing result
 */
export interface EventProcessingResult {
  event_id: string;
  event_type: EventType;
  subscriber_name: string;
  success: boolean;
  error?: string;
  retry_count: number;
  dead_letter: boolean;
  processed_at: Date;
}

/**
 * Subscriber error record
 */
export interface SubscriberErrorRecord {
  event_id: string;
  event_type: EventType;
  subscriber_name: string;
  error_message: string;
  stack_trace?: string;
  retry_count: number;
  created_at: Date;
}
