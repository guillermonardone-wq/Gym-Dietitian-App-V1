/**
 * In-Process Event Emitter
 *
 * Features:
 * - Sequential subscriber processing (not concurrent)
 * - Idempotency: events processed only once per subscriber
 * - Failure isolation: one subscriber failure doesn't block others
 * - Retry logic with exponential backoff (1s, 4s, 16s)
 * - Dead letter queue for events that fail after 3 retries
 * - No side-effect chains (subscribers cannot emit events)
 * - All results logged to event_log table
 */

import { prisma } from '@/lib/db';
import { DomainEvent, EventType, SubscriberFn, EventSubscription, EventProcessingResult } from './types';
import { randomUUID } from 'crypto';

const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [1000, 4000, 16000]; // Exponential backoff: 1s, 4s, 16s

/**
 * In-process event emitter
 */
class EventEmitter {
  private subscribers: Map<EventType, Array<{ name: string; handler: SubscriberFn }>> = new Map();

  /**
   * Register a subscriber for an event type
   */
  subscribe(eventType: EventType, subscriberName: string, handler: SubscriberFn): void {
    if (!this.subscribers.has(eventType)) {
      this.subscribers.set(eventType, []);
    }

    const handlers = this.subscribers.get(eventType)!;

    // Prevent duplicate subscribers with same name
    if (handlers.some((h) => h.name === subscriberName)) {
      console.warn(`Subscriber ${subscriberName} already registered for ${eventType}`);
      return;
    }

    handlers.push({ name: subscriberName, handler });
  }

  /**
   * Unsubscribe a handler
   */
  unsubscribe(eventType: EventType, subscriberName: string): void {
    const handlers = this.subscribers.get(eventType);
    if (!handlers) return;

    const index = handlers.findIndex((h) => h.name === subscriberName);
    if (index !== -1) {
      handlers.splice(index, 1);
    }
  }

  /**
   * Emit an event to all registered subscribers
   * Subscribers are processed SEQUENTIALLY (not concurrently)
   *
   * @returns Array of processing results for each subscriber
   */
  async emit(event: DomainEvent): Promise<EventProcessingResult[]> {
    const handlers = this.subscribers.get(event.event_type) || [];
    const results: EventProcessingResult[] = [];

    // Process each subscriber sequentially
    for (const { name, handler } of handlers) {
      const result = await this.processSubscriber(event, name, handler);
      results.push(result);
    }

    return results;
  }

  /**
   * Process a single subscriber with idempotency and retry logic
   */
  private async processSubscriber(
    event: DomainEvent,
    subscriberName: string,
    handler: SubscriberFn,
  ): Promise<EventProcessingResult> {
    // Check idempotency: has this event already been processed by this subscriber?
    const existingLog = await prisma.eventLog.findUnique({
      where: {
        event_id_subscriber_name: {
          event_id: event.event_id,
          subscriber_name: subscriberName,
        },
      },
    });

    // If already processed, skip silently
    if (existingLog) {
      return {
        event_id: event.event_id,
        event_type: event.event_type,
        subscriber_name: subscriberName,
        success: existingLog.success,
        error: existingLog.error_message || undefined,
        retry_count: existingLog.retry_count,
        dead_letter: existingLog.dead_letter,
        processed_at: existingLog.processed_at,
      };
    }

    // Attempt to process with retries
    let lastError: Error | null = null;
    let retryCount = 0;

    for (retryCount = 0; retryCount <= MAX_RETRIES; retryCount++) {
      try {
        // Apply exponential backoff before retry (not before first attempt)
        if (retryCount > 0) {
          const delayMs = RETRY_DELAYS_MS[retryCount - 1];
          await this.delay(delayMs);
        }

        // Execute subscriber handler
        await handler(event);

        // Success - log and return
        await prisma.eventLog.create({
          data: {
            event_id: event.event_id,
            event_type: event.event_type,
            subscriber_name: subscriberName,
            success: true,
            retry_count: retryCount,
            dead_letter: false,
          },
        });

        return {
          event_id: event.event_id,
          event_type: event.event_type,
          subscriber_name: subscriberName,
          success: true,
          retry_count: retryCount,
          dead_letter: false,
          processed_at: new Date(),
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Log error to subscriber_errors table
        await prisma.subscriberError.create({
          data: {
            event_id: event.event_id,
            event_type: event.event_type,
            subscriber_name: subscriberName,
            error_message: lastError.message,
            stack_trace: lastError.stack || undefined,
            retry_count: retryCount + 1,
          },
        });

        // Continue to next retry if not exhausted
        if (retryCount < MAX_RETRIES) {
          continue;
        }

        // Max retries exceeded - mark as dead letter.
        // retry_count records retries performed (first attempt is retry 0),
        // matching the success path above.
        await prisma.eventLog.create({
          data: {
            event_id: event.event_id,
            event_type: event.event_type,
            subscriber_name: subscriberName,
            success: false,
            error_message: lastError.message,
            retry_count: retryCount,
            dead_letter: true,
          },
        });

        return {
          event_id: event.event_id,
          event_type: event.event_type,
          subscriber_name: subscriberName,
          success: false,
          error: lastError.message,
          retry_count: retryCount,
          dead_letter: true,
          processed_at: new Date(),
        };
      }
    }

    // Shouldn't reach here, but handle anyway
    const errorMsg = lastError?.message || 'Unknown error';
    return {
      event_id: event.event_id,
      event_type: event.event_type,
      subscriber_name: subscriberName,
      success: false,
      error: errorMsg,
      retry_count: retryCount,
      dead_letter: true,
      processed_at: new Date(),
    };
  }

  /**
   * Helper: delay for retry backoff
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get registered subscribers count (for testing/monitoring)
   */
  getSubscriberCount(eventType?: EventType): number {
    if (eventType) {
      return this.subscribers.get(eventType)?.length || 0;
    }
    return Array.from(this.subscribers.values()).reduce((sum, handlers) => sum + handlers.length, 0);
  }

  /**
   * Get all registered subscriptions (for debugging)
   */
  getSubscriptions(): EventSubscription[] {
    const subscriptions: EventSubscription[] = [];
    for (const [eventType, handlers] of this.subscribers) {
      for (const { name, handler } of handlers) {
        subscriptions.push({
          eventType,
          subscriberName: name,
          handler,
        });
      }
    }
    return subscriptions;
  }
}

// Export singleton instance
export const eventEmitter = new EventEmitter();

/**
 * Create a new domain event
 */
export function createEvent(
  eventType: EventType,
  actorId: string,
  entityId: string,
  payload: any,
): DomainEvent {
  return {
    event_id: randomUUID(),
    event_type: eventType,
    timestamp: new Date().toISOString(),
    actor_id: actorId,
    entity_id: entityId,
    payload,
    version: 1,
  };
}
