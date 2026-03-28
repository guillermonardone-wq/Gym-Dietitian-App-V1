import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import {
  requireAdmin,
  apiResponse,
  apiError,
  createAuditLog,
} from '@/lib/api/helpers';
import { Permission } from '@/lib/modules/auth/rbac';
import { requirePermission } from '@/lib/modules/auth/rbac';
import { NotFoundError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * GET /api/clients/[id]
 * Get full client detail with intake, guides, subscription, and lifecycle state (admin only)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require admin authentication
    const user = await requireAdmin(request);

    // Check permission
    requirePermission(user.role, Permission.MANAGE_CLIENTS, user.id);

    const clientId = params.id;

    // Get client with related data
    const client = await prisma.user.findUnique({
      where: { id: clientId },
      select: {
        id: true,
        email: true,
        full_name: true,
        role: true,
        client_lifecycle_state: true,
        created_at: true,
        updated_at: true,
        subscriptions: {
          select: {
            id: true,
            plan_type: true,
            status: true,
            started_at: true,
            current_period_end: true,
            canceled_at: true,
          },
        },
        intake_records: {
          select: {
            id: true,
            version: true,
            classification: true,
            submitted_at: true,
            data: true,
            created_at: true,
          },
          orderBy: { version: 'desc' },
          take: 1,
        },
        guides: {
          select: {
            id: true,
            status: true,
            classification: true,
            created_at: true,
            locked_at: true,
          },
          orderBy: { created_at: 'desc' },
          take: 5,
        },
      },
    });

    if (!client) {
      throw new NotFoundError('Client not found');
    }

    // Create audit log for PHI access
    await createAuditLog(
      user.id,
      'PHI_ACCESS',
      'client',
      clientId,
      {
        action: 'viewed_client_details',
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        clientId,
      },
      'Client details retrieved'
    );

    return apiResponse(
      {
        client: {
          ...client,
          // Flatten some nested data
          currentIntake: client.intake_records[0] || null,
          currentSubscription: client.subscriptions[0] || null,
        },
      },
      200
    );
  } catch (error) {
    return apiError(error);
  }
}

/**
 * PATCH /api/clients/[id]
 * Update client information (admin only)
 */
export async function PATCH(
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

    // Validate client exists
    const client = await prisma.user.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      throw new NotFoundError('Client not found');
    }

    // Update only allowed fields
    const updateData: any = {};

    if (body.fullName) {
      updateData.full_name = body.fullName;
    }

    if (body.lifecycleState) {
      updateData.client_lifecycle_state = body.lifecycleState;
    }

    const updated = await prisma.user.update({
      where: { id: clientId },
      data: updateData,
      select: {
        id: true,
        email: true,
        full_name: true,
        client_lifecycle_state: true,
        updated_at: true,
      },
    });

    // Create audit log
    await createAuditLog(
      user.id,
      'CLIENT_UPDATED',
      'client',
      clientId,
      {
        changes: updateData,
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        clientId,
        changes: Object.keys(updateData),
      },
      'Client updated'
    );

    return apiResponse(updated, 200);
  } catch (error) {
    return apiError(error);
  }
}
