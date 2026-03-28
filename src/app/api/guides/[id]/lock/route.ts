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
import { NotFoundError, ForbiddenError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * POST /api/guides/[id]/lock
 * Lock/publish guide (admin only)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require admin
    const user = await requireAdmin(request);

    // Check permission
    requirePermission(user.role, Permission.LOCK_GUIDES, user.id);

    const guideId = params.id;

    // Get guide
    const guide = await prisma.guide.findUnique({
      where: { id: guideId },
      select: {
        id: true,
        user_id: true,
        status: true,
        content: true,
        macros: true,
      },
    });

    if (!guide) {
      throw new NotFoundError('Guide not found');
    }

    // Can only lock draft guides
    if (guide.status !== 'draft') {
      throw new ForbiddenError(`Cannot lock ${guide.status} guides`);
    }

    // Create version record before locking
    const lastVersion = await prisma.guideVersion.findFirst({
      where: { guide_id: guideId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    const nextVersion = (lastVersion?.version || 0) + 1;

    await prisma.guideVersion.create({
      data: {
        guide_id: guideId,
        version: nextVersion,
        content: guide.content,
        macros: guide.macros || {},
        status: 'locked',
        created_by: user.id,
      },
    });

    // Lock guide
    const now = new Date();
    const updated = await prisma.guide.update({
      where: { id: guideId },
      data: {
        status: 'locked',
        locked_at: now,
        locked_by: user.id,
      },
      select: {
        id: true,
        user_id: true,
        status: true,
        locked_at: true,
        locked_by: true,
        updated_at: true,
      },
    });

    // Create audit log
    await createAuditLog(
      user.id,
      'GUIDE_LOCKED',
      'guide',
      guideId,
      {
        targetUserId: guide.user_id,
        version: nextVersion,
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        guideId,
        targetUserId: guide.user_id,
        version: nextVersion,
      },
      'Guide locked'
    );

    return apiResponse(updated, 200, 'Guide locked successfully');
  } catch (error) {
    return apiError(error);
  }
}
