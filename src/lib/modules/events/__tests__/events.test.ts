/**
 * Event System Tests
 */

import { eventEmitter, createEvent } from '../emitter';
import { EventType, DomainEvent } from '../types';
import { randomUUID } from 'crypto';

// Mock the db module
jest.mock('@/lib/db', () => ({
  prisma: {
    eventLog: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    subscriberError: {
      create: jest.fn(),
    },
  },
}));

import { prisma } from '@/lib/db';

describe('Event Emitter', () => {
  let testEvent: DomainEvent;

  beforeEach(() => {
    jest.clearAllMocks();

    // Clear subscribers
    const subscriptions = eventEmitter.getSubscriptions();
    for (const sub of subscriptions) {
      eventEmitter.unsubscribe(sub.eventType, sub.subscriberName);
    }

    // Create test event
    testEvent = createEvent(
      EventType.MEAL_LOGGED,
      randomUUID(),
      randomUUID(),
      {
        user_id: 'user-123',
        activation_id: 'activation-456',
      },
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Event creation', () => {
    it('should create event with required fields', () => {
      expect(testEvent.event_id).toBeTruthy();
      expect(testEvent.event_type).toBe(EventType.MEAL_LOGGED);
      expect(testEvent.timestamp).toBeTruthy();
      expect(testEvent.actor_id).toBeTruthy();
      expect(testEvent.entity_id).toBeTruthy();
      expect(testEvent.payload).toBeTruthy();
      expect(testEvent.version).toBe(1);
    });

    it('should generate valid UUID for event_id', () => {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      expect(testEvent.event_id).toMatch(uuidRegex);
    });

    it('should have ISO 8601 timestamp', () => {
      const timestamp = new Date(testEvent.timestamp);
      expect(timestamp.toString()).not.toBe('Invalid Date');
    });
  });

  describe('Subscriber registration', () => {
    it('should register a subscriber', (done) => {
      const handler = jest.fn(async () => {});
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'test-subscriber', handler);

      expect(eventEmitter.getSubscriberCount(EventType.MEAL_LOGGED)).toBe(1);
      done();
    });

    it('should prevent duplicate subscriber names', (done) => {
      const handler = jest.fn(async () => {});
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'test-subscriber', handler);
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'test-subscriber', handler);

      expect(eventEmitter.getSubscriberCount(EventType.MEAL_LOGGED)).toBe(1);
      done();
    });

    it('should allow different event types', (done) => {
      const handler = jest.fn(async () => {});
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'handler1', handler);
      eventEmitter.subscribe(EventType.GUIDE_GENERATED, 'handler2', handler);

      expect(eventEmitter.getSubscriberCount(EventType.MEAL_LOGGED)).toBe(1);
      expect(eventEmitter.getSubscriberCount(EventType.GUIDE_GENERATED)).toBe(1);
      done();
    });
  });

  describe('Event emission', () => {
    it('should call all registered subscribers', async () => {
      const handler1 = jest.fn(async () => {});
      const handler2 = jest.fn(async () => {});

      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'subscriber1', handler1);
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'subscriber2', handler2);

      (prisma.eventLog.findUnique as any).mockResolvedValue(null);
      (prisma.eventLog.create as any).mockResolvedValue({});

      await eventEmitter.emit(testEvent);

      expect(handler1).toHaveBeenCalledWith(testEvent);
      expect(handler2).toHaveBeenCalledWith(testEvent);
    });

    it('should emit event with unregistered type gracefully', async () => {
      (prisma.eventLog.findUnique as any).mockResolvedValue(null);
      (prisma.eventLog.create as any).mockResolvedValue({});

      const unregisteredEvent = createEvent(EventType.GUIDE_LOCKED, randomUUID(), randomUUID(), {});

      const results = await eventEmitter.emit(unregisteredEvent);

      expect(results).toEqual([]);
    });
  });

  describe('Idempotency', () => {
    it('should skip processing if event already processed by subscriber', async () => {
      const handler = jest.fn(async () => {});
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'idempotent-subscriber', handler);

      const existingLog = {
        event_id: testEvent.event_id,
        subscriber_name: 'idempotent-subscriber',
        success: true,
        error_message: null,
        retry_count: 0,
        dead_letter: false,
        processed_at: new Date(),
      };

      (prisma.eventLog.findUnique as any).mockResolvedValueOnce(existingLog);

      const results = await eventEmitter.emit(testEvent);

      // Handler should not be called since event was already processed
      expect(handler).not.toHaveBeenCalled();

      // Should return existing log result
      expect(results[0].success).toBe(true);
      expect(results[0].retry_count).toBe(0);
    });

    it('should process same event twice with different subscriber names', async () => {
      const handler1 = jest.fn(async () => {});
      const handler2 = jest.fn(async () => {});

      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'subscriber1', handler1);
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'subscriber2', handler2);

      (prisma.eventLog.findUnique as any)
        .mockResolvedValueOnce(null) // subscriber1 - not yet processed
        .mockResolvedValueOnce(null); // subscriber2 - not yet processed

      (prisma.eventLog.create as any).mockResolvedValue({});

      await eventEmitter.emit(testEvent);

      expect(handler1).toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();
    });
  });

  describe('Failure isolation', () => {
    it('should not block other subscribers if one fails', async () => {
      const handler1 = jest.fn(async () => {
        throw new Error('Handler 1 failed');
      });
      const handler2 = jest.fn(async () => {});

      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'failing-subscriber', handler1);
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'successful-subscriber', handler2);

      (prisma.eventLog.findUnique as any)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      (prisma.subscriberError.create as any).mockResolvedValue({});
      (prisma.eventLog.create as any).mockResolvedValue({});

      const results = await eventEmitter.emit(testEvent);

      // Both handlers should be called
      expect(handler1).toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();

      // First result should be failure, second should be success
      expect(results[0].success).toBe(false);
      expect(results[1].success).toBe(true);
    }, 30000);
  });

  describe('Sequential processing', () => {
    it('should process subscribers sequentially', async () => {
      const callOrder: string[] = [];

      const handler1 = jest.fn(async () => {
        callOrder.push('handler1');
      });
      const handler2 = jest.fn(async () => {
        callOrder.push('handler2');
      });
      const handler3 = jest.fn(async () => {
        callOrder.push('handler3');
      });

      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'first', handler1);
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'second', handler2);
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'third', handler3);

      (prisma.eventLog.findUnique as any).mockResolvedValue(null);
      (prisma.eventLog.create as any).mockResolvedValue({});

      await eventEmitter.emit(testEvent);

      // Verify sequential order
      expect(callOrder).toEqual(['handler1', 'handler2', 'handler3']);
    });
  });

  describe('Retry logic', () => {
    it('should retry failed handler up to 3 times', async () => {
      let attemptCount = 0;
      const handler = jest.fn(async () => {
        attemptCount++;
        if (attemptCount < 3) {
          throw new Error('Temporary failure');
        }
        // Third attempt succeeds
      });

      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'retry-subscriber', handler);

      (prisma.eventLog.findUnique as any).mockResolvedValue(null);
      (prisma.subscriberError.create as any).mockResolvedValue({});
      (prisma.eventLog.create as any).mockResolvedValue({});

      const results = await eventEmitter.emit(testEvent);

      expect(handler).toHaveBeenCalledTimes(3);
      expect(results[0].success).toBe(true);
      expect(results[0].retry_count).toBe(2); // 0-indexed, so 2 retries
    }, 30000);

    it('should mark as dead_letter after max retries', async () => {
      const handler = jest.fn(async () => {
        throw new Error('Permanent failure');
      });

      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'dead-letter-subscriber', handler);

      (prisma.eventLog.findUnique as any).mockResolvedValue(null);
      (prisma.subscriberError.create as any).mockResolvedValue({});
      (prisma.eventLog.create as any).mockResolvedValue({});

      const results = await eventEmitter.emit(testEvent);

      expect(handler).toHaveBeenCalledTimes(4); // Initial + 3 retries
      expect(results[0].success).toBe(false);
      expect(results[0].dead_letter).toBe(true);
      expect(results[0].retry_count).toBe(3);

      // Verify dead_letter was logged
      const deadLetterCall = (prisma.eventLog.create as any).mock.calls.find(
        (call: any) => call[0].data.dead_letter === true,
      );
      expect(deadLetterCall).toBeTruthy();
    }, 30000);
  });

  describe('Error logging', () => {
    it('should log errors to subscriber_errors table', async () => {
      const handler = jest.fn(async () => {
        throw new Error('Test error message');
      });

      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'error-logging-subscriber', handler);

      (prisma.eventLog.findUnique as any).mockResolvedValue(null);
      (prisma.subscriberError.create as any).mockResolvedValue({});
      (prisma.eventLog.create as any).mockResolvedValue({});

      await eventEmitter.emit(testEvent);

      // Verify subscriber_errors was called
      expect(prisma.subscriberError.create).toHaveBeenCalled();

      const errorCall = (prisma.subscriberError.create as any).mock.calls[0][0];
      expect(errorCall.data.error_message).toContain('Test error message');
      expect(errorCall.data.event_id).toBe(testEvent.event_id);
    }, 30000);
  });

  describe('Event processing results', () => {
    it('should return processing results for each subscriber', async () => {
      const handler1 = jest.fn(async () => {});
      const handler2 = jest.fn(async () => {});

      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'sub1', handler1);
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'sub2', handler2);

      (prisma.eventLog.findUnique as any).mockResolvedValue(null);
      (prisma.eventLog.create as any).mockResolvedValue({});

      const results = await eventEmitter.emit(testEvent);

      expect(results).toHaveLength(2);
      expect(results[0]).toMatchObject({
        event_id: testEvent.event_id,
        event_type: EventType.MEAL_LOGGED,
        subscriber_name: 'sub1',
        success: true,
      });
      expect(results[1]).toMatchObject({
        event_id: testEvent.event_id,
        event_type: EventType.MEAL_LOGGED,
        subscriber_name: 'sub2',
        success: true,
      });
    });
  });

  describe('Unsubscribe', () => {
    it('should unsubscribe a handler', (done) => {
      const handler = jest.fn(async () => {});
      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'temp-subscriber', handler);
      expect(eventEmitter.getSubscriberCount(EventType.MEAL_LOGGED)).toBe(1);

      eventEmitter.unsubscribe(EventType.MEAL_LOGGED, 'temp-subscriber');
      expect(eventEmitter.getSubscriberCount(EventType.MEAL_LOGGED)).toBe(0);
      done();
    });
  });

  describe('getSubscriptions', () => {
    it('should return all subscriptions', (done) => {
      const handler1 = jest.fn(async () => {});
      const handler2 = jest.fn(async () => {});

      eventEmitter.subscribe(EventType.MEAL_LOGGED, 'sub1', handler1);
      eventEmitter.subscribe(EventType.GUIDE_GENERATED, 'sub2', handler2);

      const subs = eventEmitter.getSubscriptions();
      expect(subs).toHaveLength(2);
      expect(subs[0].subscriberName).toBe('sub1');
      expect(subs[1].subscriberName).toBe('sub2');
      done();
    });
  });
});
