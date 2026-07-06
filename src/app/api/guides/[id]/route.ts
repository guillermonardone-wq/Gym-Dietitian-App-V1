import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  requireAuth,
  requireAdmin,
  apiResponse,
  apiError,
  createAuditLog,
  validateRequest,
} from '@/lib/api/helpers';
import { Permission } from '@/lib/modules/auth/rbac';
import { requirePermission } from '@/lib/modules/auth/rbac';
import { NotFoundError, ForbiddenError } from '@/lib/errors';
import { UserRole } from '@prisma/client';
import logger from '@/lib/logger';

/**
 * GET /api/guides/[id]
 * Returns guide with version history
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request);
    const guideId = params.id;

    // Get guide
    const guide = await prisma.guide.findUnique({
      where: { id: guideId },
      select: {
        id: true,
        user_id: true,
        status: true,
        classification: true,
        content: true,
        macros: true,
        manifest: true,
        model_version: true,
        generation_duration_ms: true,
        total_tokens: true,
        locked_at: true,
        locked_by: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!guide) {
      throw new NotFoundError('Guide not found');
    }

    // Check access: admin can view any, client can only view own
    if (user.role !== UserRole.ADMIN && user.id !== guide.user_id) {
      throw new ForbiddenError('You do not have access to this guide');
    }

    // Get version history
    const versions = await prisma.guideVersion.findMany({
      where: { guide_id: guideId },
      select: {
        id: true,
        version: true,
        status: true,
        created_by: true,
        created_at: true,
      },
      orderBy: { version: 'desc' },
    });

    logger.info(
      {
        userId: user.id,
        guideId,
        isOwner: user.id === guide.user_id,
      },
      'Guide retrieved'
    );

    return apiResponse(
      {
        guide,
        versions,
      },
      200
    );
  } catch (error) {
    return apiError(error);
  }
}

/**
 * PATCH /api/guides/[id]
 * Update draft content
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request);
    const guideId = params.id;

    const body = await request.json();

    // Validate request body
    const updateGuideSchema = z.object({
      content: z.string().min(1),
      macros: z.record(z.string(), z.unknown()).optional(),
      manifest: z.record(z.string(), z.unknown()).optional(),
    });

    const validation = validateRequest(body, updateGuideSchema);
    if (!validation.success) {
      return apiError(validation.error);
    }

    const { content, macros, manifest } = validation.data;

    // Get guide
    const guide = await prisma.guide.findUnique({
      where: { id: guideId },
      select: {
        id: true,
        user_id: true,
        status: true,
      },
    });

    if (!guide) {
      throw new NotFoundError('Guide not found');
    }

    // Check access and permissions
    if (user.role !== UserRole.ADMIN && user.id !== guide.user_id) {
      throw new ForbiddenError('You do not have access to this guide');
    }

    // Only admins can edit
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenError('Only admins can edit guides');
    }

    requirePermission(user.role, Permission.GENERATE_GUIDES, user.id);

    // Can only edit draft guides
    if (guide.status !== 'draft') {
      throw new ForbiddenError(`Cannot edit ${guide.status} guides`);
    }

    // Update guide
    const updateData: any = { content };
    if (macros) updateData.macros = macros;
    if (manifest) updateData.manifest = manifest;

    const updated = await prisma.guide.update({
      where: { id: guideId },
      data: updateData,
      select: {
        id: true,
        status: true,
        content: true,
        updated_at: true,
      },
    });

    // Create audit log
    await createAuditLog(
      user.id,
      'GUIDE_UPDATED',
      'guide',
      guideId,
      {
        targetUserId: guide.user_id,
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        guideId,
      },
      'Guide content updated'
    );

    return apiResponse(updated, 200);
  } catch (error) {
    return apiError(error);
  }
}
