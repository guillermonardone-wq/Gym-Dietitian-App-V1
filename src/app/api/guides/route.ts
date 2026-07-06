import { NextRequest } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import {
  requireAuth,
  requireAdmin,
  apiResponse,
  apiError,
  parsePagination,
  validateRequest,
} from '@/lib/api/helpers';
import { Permission } from '@/lib/modules/auth/rbac';
import { requirePermission } from '@/lib/modules/auth/rbac';
import { NotFoundError } from '@/lib/errors';
import { UserRole } from '@prisma/client';
import logger from '@/lib/logger';

/**
 * GET /api/guides
 * Returns guides - admin sees all, client sees own
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);

    // Parse pagination
    const { page, limit } = parsePagination(request.nextUrl.searchParams);

    // Build query based on role
    const where: any = {};

    if (user.role !== UserRole.ADMIN) {
      where.user_id = user.id;
    }

    // Get total count
    const total = await prisma.guide.count({ where });

    // Get guides
    const guides = await prisma.guide.findMany({
      where,
      select: {
        id: true,
        user_id: true,
        status: true,
        classification: true,
        created_at: true,
        updated_at: true,
        locked_at: true,
        locked_by: true,
        user: {
          select: {
            email: true,
            full_name: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    logger.info(
      {
        userId: user.id,
        isAdmin: user.role === UserRole.ADMIN,
        count: guides.length,
      },
      'Guides retrieved'
    );

    return apiResponse(
      {
        guides,
        total,
        page,
        limit,
      },
      200
    );
  } catch (error) {
    return apiError(error);
  }
}

/**
 * POST /api/guides
 * Create guide draft (admin only)
 */
export async function POST(request: NextRequest) {
  try {
    // Require admin
    const user = await requireAdmin(request);

    // Check permission
    requirePermission(user.role, Permission.GENERATE_GUIDES, user.id);

    const body = await request.json();

    // Validate request body
    const createGuideSchema = z.object({
      userId: z.string().uuid(),
      intakeRecordId: z.string().uuid(),
      classification: z.enum(['STANDARD_BODY_RECOMP', 'ADVANCED_CARB_CYCLING', 'CLINICAL_ANTI_INFLAMMATORY']),
      content: z.string().min(1),
      macros: z.record(z.string(), z.unknown()).optional(),
      manifest: z.record(z.string(), z.unknown()).optional(),
    });

    const validation = validateRequest(body, createGuideSchema);
    if (!validation.success) {
      return apiError(validation.error);
    }

    const { userId, intakeRecordId, classification, content, macros, manifest } = validation.data;

    // Verify user exists
    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!targetUser) {
      throw new NotFoundError('User not found');
    }

    // Verify intake record exists and belongs to user
    const intakeRecord = await prisma.intakeRecord.findUnique({
      where: { id: intakeRecordId },
    });

    if (!intakeRecord || intakeRecord.user_id !== userId) {
      throw new NotFoundError('Intake record not found');
    }

    // Create guide
    const newGuide = await prisma.guide.create({
      data: {
        user_id: userId,
        intake_record_id: intakeRecordId,
        classification: classification as any,
        status: 'draft',
        content,
        macros: (macros || {}) as Prisma.InputJsonObject,
        manifest: (manifest || {}) as Prisma.InputJsonObject,
      },
      select: {
        id: true,
        user_id: true,
        status: true,
        classification: true,
        content: true,
        created_at: true,
      },
    });

    logger.info(
      {
        userId: user.id,
        guideId: newGuide.id,
        targetUserId: userId,
        classification,
      },
      'Guide created'
    );

    return apiResponse(newGuide, 201);
  } catch (error) {
    return apiError(error);
  }
}
