# Module Quick Reference Guide

## File Locations

### Module 1: Lifecycle State Machine
```
src/lib/modules/lifecycle/
├── types.ts              # Enums and type definitions
├── machine.ts            # State machine implementation
└── __tests__/
    └── lifecycle.test.ts # 50+ test cases
```

### Module 2: Event System
```
src/lib/modules/events/
├── types.ts              # Event type definitions
├── emitter.ts            # Event emitter implementation
└── __tests__/
    └── events.test.ts    # 40+ test cases
```

### Module 3: Audit Logging
```
src/lib/modules/audit/
├── types.ts              # Audit types and actions
├── service.ts            # Audit service implementation
└── __tests__/
    └── audit.test.ts     # 30+ test cases
```

---

## Key Functions

### Lifecycle (lifecycle/machine.ts)

| Function | Purpose |
|----------|---------|
| `canTransition(from, to)` | Check if transition is valid |
| `transition(userId, targetState, actorId)` | Perform state transition |
| `getAvailableTransitions(state)` | Get valid next states |
| `getStateDescription(state)` | Get state display info |
| `getAllTransitionRules()` | Get all transition rules |
| `isValidState(state)` | Validate state enum |

### Events (events/emitter.ts)

| Class/Function | Purpose |
|----------------|---------|
| `eventEmitter.subscribe(type, name, handler)` | Register event handler |
| `eventEmitter.unsubscribe(type, name)` | Unregister handler |
| `eventEmitter.emit(event)` | Emit event to all subscribers |
| `createEvent(type, actorId, entityId, payload)` | Create new event |

### Audit (audit/service.ts)

| Method | Purpose |
|--------|---------|
| `logAction(params)` | Log an action (append-only) |
| `getAuditLog(filters, adminId)` | Query logs (admin only) |
| `getUserAuditLog(userId, requesterId, filters)` | Query user's own logs |

---

## Common Patterns

### Perform a State Transition
```typescript
import { transition, getAvailableTransitions } from '@/lib/modules/lifecycle/machine';
import { ClientLifecycleState } from '@/lib/modules/lifecycle/types';

// Check what's allowed
const next = getAvailableTransitions(ClientLifecycleState.LEAD);
// Returns: [ClientLifecycleState.BOOKED]

// Perform transition
await transition('client-id', ClientLifecycleState.BOOKED, 'admin-id', 'reason');
```

### Subscribe to an Event
```typescript
import { eventEmitter, EventType } from '@/lib/modules/events';

eventEmitter.subscribe(EventType.MEAL_LOGGED, 'my-subscriber', async (event) => {
  // Handle meal logged event
  console.log(event.payload);
  // Can call other services, update data, etc.
  // But CANNOT emit another event
});
```

### Emit an Event
```typescript
import { eventEmitter, createEvent } from '@/lib/modules/events/emitter';
import { EventType } from '@/lib/modules/events/types';

const event = createEvent(
  EventType.MEAL_LOGGED,
  actorId,      // who triggered it
  userId,       // what entity
  {             // payload
    user_id: userId,
    activation_id: activationId,
    log_type: 'plan_confirm',
  }
);

const results = await eventEmitter.emit(event);
// Results: [{ success, retry_count, dead_letter }, ...]
```

### Log an Action
```typescript
import { auditService, AuditAction } from '@/lib/modules/audit';

await auditService.logAction({
  userId: 'admin-id',
  action: AuditAction.GUIDE_GENERATED,
  resourceType: 'Guide',
  resourceId: 'guide-123',
  ipAddress: '192.168.1.1',
  userAgent: 'Mozilla/5.0',
  metadata: { version: '2.1', duration_ms: 5000 }, // NO PII/PHI!
});
```

### Query Audit Logs (Admin)
```typescript
import { auditService, AuditAction } from '@/lib/modules/audit';

const logs = await auditService.getAuditLog(
  {
    userId: 'client-123',
    action: AuditAction.LIFECYCLE_TRANSITION,
    dateRange: {
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
    },
    pagination: { limit: 50, offset: 0 },
  },
  adminUserId, // Must be ADMIN role
);
```

---

## State Machine Diagram

```
lead
  ↓
booked ← (no-show/decline)
  ↓
signed
  ↓
intake_started
  ↓
intake_complete
  ↓
guide_draft ↔ (regeneration)
  ↓
guide_locked
  ↓
activated
  ↓
active ←→ disengaged (meal logged / no activity)
  ↓ ↑
completed → intake_started (new cycle)
```

---

## Event Type Reference

| Event | Triggered When | Payload Includes |
|-------|---|---|
| `meal_logged` | User logs a meal | user_id, activation_id, log_type, macros |
| `guide_generated` | Guide created from intake | guide_id, classification, duration, tokens |
| `guide_locked` | Guide finalized | guide_id, locked_by, locked_at |
| `program_activated` | Program starts | activation_id, start_date, meal_schedules |
| `daily_completed` | Daily summary created | adherence_score, meals_logged |
| `intake_submitted` | Intake form submitted | intake_record_id, classification, version |

---

## Audit Action Reference

**Health Information** (PHI):
- `PHI_ACCESS` - Someone viewed health data
- `PHI_UPDATE` - Health data was modified

**Authentication**:
- `LOGIN` - User logged in
- `LOGOUT` - User logged out

**Guide Management**:
- `GUIDE_GENERATED` - New guide created
- `GUIDE_LOCKED` - Guide finalized
- `GUIDE_VIEWED` - User viewed guide

**Client Data**:
- `INTAKE_SUBMITTED` - Intake form completed
- `FOOD_LOGGED` - Meal log entry
- `CLASSIFICATION_OVERRIDE` - Classification manually changed

**Administrative**:
- `LIFECYCLE_TRANSITION` - Client state changed
- `SUBSCRIPTION_CHANGED` - Plan/payment changed
- `ADMIN_ACTION` - Generic admin action

---

## Critical Rules

### Lifecycle
- ❌ Cannot skip states (e.g., lead → active is invalid)
- ✅ Some states allow regeneration (guide_draft → guide_draft)
- ✅ Some states allow rollback (booked → lead)

### Events
- ❌ Subscribers CANNOT emit other events
- ✅ Events are processed sequentially (order guaranteed)
- ✅ Same event won't process twice for same subscriber
- ✅ Failing subscriber doesn't block others
- ✅ Failed events retry 3 times with backoff, then dead-letter

### Audit
- ❌ NO DELETE or UPDATE operations (append-only)
- ❌ NO sensitive data in metadata (validated automatically)
- ✅ Only admins can query other users' logs
- ✅ Users can query their own logs
- ✅ All access recorded in audit log

---

## Testing

All modules include comprehensive test suites:

```bash
# Run tests
npm test -- lifecycle.test.ts
npm test -- events.test.ts
npm test -- audit.test.ts

# Run all module tests
npm test -- __tests__
```

Tests use mocked Prisma (no database required) and cover:
- Happy path scenarios
- Edge cases and invalid inputs
- Error handling and recovery
- Idempotency and thread-safety
- Access control and permissions

---

## Integration Checklist

- [ ] Import types in your modules
- [ ] Subscribe to events that affect your domain
- [ ] Log audit entries for sensitive operations
- [ ] Check available transitions before state changes
- [ ] Handle event processing failures gracefully
- [ ] Never emit events from subscribers
- [ ] Never log PII/PHI in audit metadata
- [ ] Always pass correct actor/user IDs
- [ ] Use transactions for multi-step operations
