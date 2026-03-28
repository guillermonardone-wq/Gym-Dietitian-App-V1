import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  requireAdmin,
  apiResponse,
  apiError,
  createAuditLog,
  validateRequest,
} from '@/lib/api/helpers';
import { Permission } from '@/lib/modules/auth/rbac';
import { requirePermission } from '@/lib/modules/auth/rbac';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { ClientLifecycleState } from '@prisma/client';
import logger from '@/lib/logger';

/**
 * Lifecycle state machine - defines valid transitions
 */
const lifecycleTransitions: Record<ClientLifecycleState, ClientLifecycleState[]> = {
  lead: ['booked', 'completed'],
  booked: ['signed', 'lead', 'completed'],
  signed: ['intake_started', 'lead', 'completed'],
  intake_started: ['intake_complete', 'signed', 'completed'],
  intake_complete: ['guide_draft', 'intake_started', 'completed'],
  guide_draft: ['guide_locked', 'intake_complete', 'completed'],
  guide_locked: ['activated', 'guide_draft', 'completed'],
  activated: ['active', 'guide_locked', 'completed'],
  active: ['disengaged', 'completed'],
  disengaged: ['active', 'completed'],
  completed: [],
};

/**
 * POST /api/clients/[id]/lifecycle
 * Transition client lifecycle state (admin only)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require admin authentication
    const user = await requireAdmin(request);

    // Check permission
    requirePermission(user.role, Permission.MANAGE_CLIENTS, user.id);

    const clientId = params.id;
    const body = await request.json();

    // Validate request body
    const transitionSchema = z.object({
      targetState: z.string(),
    });

    const validation = validateRequest(body, transitionSchema);
    if (!validation.success) {
      return apiError(validation.error);
    }

    const { targetState } = validation.data;

    // Verify target state is valid
    if (!Object.values(ClientLifecycleState).includes(targetState as ClientLifecycleState)) {
      throw new ValidationError(`Invalid lifecycle state: ${targetState}`);
    }

    // Get current client state
    const client = await prisma.user.findUnique({
      where: { id: clientId },
      select: {
        id: true,
        full_name: true,
        client_lifecycle_state: true,
      },
    });

    if (!client) {
      throw new NotFoundError('Client not found');
    }

    const currentState = client.client_lifecycle_state as ClientLifecycleState;

    // Validate transition is allowed
    const allowedTransitions = lifecycleTransitions[currentState] || [];
    if (!allowedTransitions.includes(targetState as ClientLifecycleState)) {
      throw new ValidationError(
        `Cannot transition from ${currentState} to ${targetState}. Allowed transitions: ${allowedTransitions.join(', ')}`
      );
    }

    // Update client state
    const updated = await prisma.user.update({
      where: { id: clientId },
      data: {
        client_lifecycle_state: targetState as ClientLifecycleState,
      },
      select: {
        id: true,
        full_name: true,
        client_lifecycle_state: true,
        updated_at: true,
      },
    });

    // Create audit log
    await createAuditLog(
      user.id,
      'LIFECYCLE_TRANSITION',
      'client',
      clientId,
      {
        fromState: currentState,
        toState: targetState,
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        clientId,
        fromState: currentState,
        toState: targetState,
      },
      'Client lifecycle transitioned'
    );

    return apiResponse(updated, 200, `Client transitioned from ${currentState} to ${targetState}`);
  } catch (error) {
    return apiError(error);
  }
}
