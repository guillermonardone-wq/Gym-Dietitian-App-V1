import { NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  apiError,
  apiResponse,
  createAuditLog,
  requireAuth,
  validateRequest,
} from '@/lib/api/helpers';
import { NotFoundError } from '@/lib/errors';
import {
  deriveGuideMacros,
  extractGuideGenerationContext,
  generateGuideWithClaude,
} from '@/lib/modules/intelligence/guide-generator';
import logger from '@/lib/logger';

const guideClassificationSchema = z.enum([
  'STANDARD_BODY_RECOMP',
  'ADVANCED_CARB_CYCLING',
  'CLINICAL_ANTI_INFLAMMATORY',
]);

function serializeJsonForComparison(value: Prisma.JsonValue | null) {
  return JSON.stringify(value ?? null);
}

/**
 * POST /api/guides/generate
 * Generate or retrieve the current user's personalized guide draft.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const body = await request.json().catch(() => ({}));
    const validation = validateRequest(
      body,
      z.object({
        intakeId: z.string().uuid().optional(),
        draftData: z.record(z.string(), z.unknown()).optional(),
        classification: guideClassificationSchema.optional(),
      })
    );

    if (!validation.success) {
      return apiError(validation.error);
    }

    const selectedIntake = validation.data.intakeId
      ? await prisma.intakeRecord.findUnique({
          where: { id: validation.data.intakeId },
          select: {
            id: true,
            user_id: true,
            data: true,
            classification: true,
            macros: true,
            version: true,
          },
        })
      : await prisma.intakeRecord.findFirst({
          where: { user_id: user.id },
          orderBy: { version: 'desc' },
          select: {
            id: true,
            user_id: true,
            data: true,
            classification: true,
            macros: true,
            version: true,
          },
        });

    let intake = selectedIntake;

    if (intake && intake.user_id !== user.id) {
      throw new NotFoundError('No saved intake was found for guide generation.');
    }

    if (!validation.data.intakeId && validation.data.draftData) {
      const draftContext = extractGuideGenerationContext(
        validation.data.draftData,
        validation.data.classification
      );
      const latestDraftData = validation.data.draftData as Prisma.InputJsonObject;
      const latestDraftSignature = JSON.stringify(validation.data.draftData);
      const existingDraftSignature = serializeJsonForComparison(
        intake?.data as Prisma.JsonValue | null
      );

      if (
        !intake ||
        existingDraftSignature !== latestDraftSignature ||
        intake.classification !== draftContext.classification
      ) {
        intake = await prisma.intakeRecord.create({
          data: {
            user_id: user.id,
            version: (intake?.version || 0) + 1,
            data: latestDraftData,
            classification: draftContext.classification,
          },
          select: {
            id: true,
            user_id: true,
            data: true,
            classification: true,
            macros: true,
            version: true,
          },
        });
      }
    }

    if (!intake || intake.user_id !== user.id) {
      throw new NotFoundError('No saved intake was found for guide generation.');
    }

    const existingGuide = await prisma.guide.findFirst({
      where: {
        user_id: user.id,
        intake_record_id: intake.id,
      },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        status: true,
        classification: true,
        created_at: true,
      },
    });

    if (existingGuide) {
      return apiResponse(
        {
          guide: existingGuide,
          created: false,
        },
        200
      );
    }

    const context = extractGuideGenerationContext(
      intake.data,
      intake.classification
    );
    const macros =
      (intake.macros as unknown as
        | {
            dailyCalories?: number;
            proteinG?: number;
            carbsG?: number;
            fatG?: number;
          }
        | null) &&
      typeof (intake.macros as { dailyCalories?: number }).dailyCalories === 'number'
        ? (intake.macros as unknown as {
            dailyCalories: number;
            proteinG: number;
            carbsG: number;
            fatG: number;
          })
        : deriveGuideMacros(context.classification, context.formData);

    const startedAt = Date.now();
    const generated = await generateGuideWithClaude({
      clientName: user.fullName,
      classification: context.classification,
      reasoning: context.reasoning,
      formData: context.formData,
      macros,
      manifest: context.manifest,
    });
    const generationDurationMs = Date.now() - startedAt;

    const createdGuide = await prisma.$transaction(async (tx) => {
      const guide = await tx.guide.create({
        data: {
          user_id: user.id,
          intake_record_id: intake.id,
          classification: context.classification,
          status: 'draft',
          content: generated.content,
          macros: macros as unknown as Prisma.InputJsonObject,
          manifest: context.manifest as unknown as Prisma.InputJsonObject,
          model_version: generated.modelVersion,
          generation_duration_ms: generationDurationMs,
          total_tokens: generated.totalTokens,
        },
        select: {
          id: true,
          user_id: true,
          status: true,
          classification: true,
          created_at: true,
        },
      });

      await tx.guideVersion.create({
        data: {
          guide_id: guide.id,
          version: 1,
          content: generated.content,
          macros: macros as unknown as Prisma.InputJsonObject,
          status: 'draft',
          created_by: user.id,
        },
      });

      const promotableStates = new Set([
        null,
        'lead',
        'booked',
        'signed',
        'intake_started',
        'intake_complete',
      ]);

      const currentState = await tx.user.findUnique({
        where: { id: user.id },
        select: { client_lifecycle_state: true },
      });

      if (
        promotableStates.has(currentState?.client_lifecycle_state || null)
      ) {
        await tx.user.update({
          where: { id: user.id },
          data: {
            client_lifecycle_state: 'guide_draft',
          },
        });
      }

      return guide;
    });

    await createAuditLog(
      user.id,
      'GUIDE_GENERATED',
      'guide',
      createdGuide.id,
      {
        targetUserId: user.id,
        intakeRecordId: intake.id,
        classification: context.classification,
        generationDurationMs,
        modelVersion: generated.modelVersion,
        totalTokens: generated.totalTokens,
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        guideId: createdGuide.id,
        classification: context.classification,
        generationDurationMs,
        modelVersion: generated.modelVersion,
      },
      'Guide generated through intelligence layer'
    );

    return apiResponse(
      {
        guide: createdGuide,
        created: true,
      },
      201
    );
  } catch (error) {
    return apiError(error);
  }
}
