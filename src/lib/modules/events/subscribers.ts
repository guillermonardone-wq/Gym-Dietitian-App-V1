import { eventEmitter } from './emitter';
import { EventType } from './types';
import logger from '@/lib/logger';

let registered = false;

/**
 * Register the in-process event subscribers. Idempotent — safe to call on
 * every request. For M2 the intake-completion subscriber is a stub that logs;
 * email delivery to Sandra comes in a later milestone.
 */
export function registerEventSubscribers(): void {
  if (registered) return;
  registered = true;

  eventEmitter.subscribe(
    EventType.INTAKE_SUBMITTED,
    'sandra-intake-notification',
    async (event) => {
      logger.info(
        { eventId: event.event_id, payload: event.payload },
        'Intake submitted — notify Sandra (stub subscriber; email pending)'
      );
    }
  );
}
