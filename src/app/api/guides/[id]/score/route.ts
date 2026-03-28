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
import { NotFoundError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * POST /api/guides/[id]/score
 * Submit quality scores for a guide (admin only)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require admin
    const user = await requireAdmin(request);

    // Check permission
    requirePermission(user.role, Permission.SCORE_GUIDES, user.id);

    const guideId = params.id;
    const body = await request.json();

    // Validate request body
    const scoreSchema = z.object({
      macroAccuracy: z.number().int().min(0).max(10),
      clinicalCorrectness: z.number().int().min(0).max(10),
      voiceMatch: z.number().int().min(0).max(10),
      completeness: z.number().int().min(0).max(10),
      actionability: z.number().int().min(0).max(10),
      notes: z.string().optional(),
      guideVersionId: z.string().uuid().optional(),
    });

    const validation = validateRequest(body, scoreSchema);
    if (!validation.success) {
      return apiError(validation.error);
    }

    const {
      macroAccuracy,
      clinicalCorrectness,
      voiceMatch,
      completeness,
      actionability,
      notes,
      guideVersionId,
    } = validation.data;

    // Verify guide exists
    const guide = await prisma.guide.findUnique({
      where: { id: guideId },
      select: {
        id: true,
        user_id: true,
      },
    });

    if (!guide) {
      throw new NotFoundError('Guide not found');
    }

    // If guideVersionId provided, verify it belongs to this guide
    if (guideVersionId) {
      const version = await prisma.guideVersion.findUnique({
        where: { id: guideVersionId },
      });

      if (!version || version.guide_id !== guideId) {
        throw new NotFoundError('Guide version not found');
      }
    }

    // Create quality score
    const score = await prisma.guideQualityScore.create({
      data: {
        guide_id: guideId,
        guide_version_id: guideVersionId || undefined,
        scored_by: user.id,
        macro_accuracy: macroAccuracy,
        clinical_correctness: clinicalCorrectness,
        voice_match: voiceMatch,
        completeness,
        actionability,
        notes: notes || undefined,
      },
      select: {
        id: true,
        guide_id: true,
        guide_version_id: true,
        macro_accuracy: true,
        clinical_correctness: true,
        voice_match: true,
        completeness: true,
        actionability: true,
        notes: true,
        created_at: true,
      },
    });

    // Calculate average score
    const avgScore =
      (macroAccuracy + clinicalCorrectness + voiceMatch + completeness + actionability) / 5;

    // Create audit log
    await createAuditLog(
      user.id,
      'GUIDE_SCORED',
      'guide',
      guideId,
      {
        targetUserId: guide.user_id,
        scoreId: score.id,
        averageScore: avgScore,
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        guideId,
        scoreId: score.id,
        averageScore: avgScore,
      },
      'Guide scored'
    );

    return apiResponse(score, 201);
  } catch (error) {
    return apiError(error);
  }
}
