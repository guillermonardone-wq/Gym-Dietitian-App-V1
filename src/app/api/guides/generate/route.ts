import { NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getAnthropicModel } from '@/lib/env';
import {
  apiError,
  apiResponse,
  createAuditLog,
  requireAuth,
  validateRequest,
} from '@/lib/api/helpers';
import { NotFoundError, ValidationError } from '@/lib/errors';
import {
  buildGuideGenerationPrompt,
  deriveGuideMacros,
  extractGuideGenerationContext,
  generateGuideWithClaude,
  validateGeneratedGuideContent,
} from '@/lib/modules/intelligence/guide-generator';
import logger from '@/lib/logger';

const guideClassificationSchema = z.enum([
  'STANDARD_BODY_RECOMP',
  'ADVANCED_CARB_CYCLING',
  'CLINICAL_ANTI_INFLAMMATORY',
  'RECOMP_ON_PROTOCOL',
]);

const GUIDE_GENERATION_PROMPT_SECTION = 'guide_generation_system';

type IntakeSnapshot = {
  id: string;
  user_id: string;
  data: Prisma.JsonValue;
  classification: z.infer<typeof guideClassificationSchema> | null;
  macros: Prisma.JsonValue | null;
  version: number;
};

type GuideMacrosSnapshot = {
  dailyCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

function normalizeJsonForComparison(value: Prisma.JsonValue | null): Prisma.JsonValue {
  if (Array.isArray(value)) {
    return value.map((entry) =>
      normalizeJsonForComparison(entry as Prisma.JsonValue)
    ) as Prisma.JsonArray;
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [
          key,
          normalizeJsonForComparison(entry as Prisma.JsonValue),
        ])
    ) as Prisma.JsonObject;
  }

  return value;
}

function serializeJsonForComparison(value: Prisma.JsonValue | null) {
  return JSON.stringify(normalizeJsonForComparison(value ?? null));
}

function isGuideMacros(value: unknown): value is GuideMacrosSnapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.dailyCalories === 'number' &&
    typeof candidate.proteinG === 'number' &&
    typeof candidate.carbsG === 'number' &&
    typeof candidate.fatG === 'number'
  );
}

function compilePromptText(system: string, prompt: string) {
  return ['[SYSTEM]', system, '', '[USER]', prompt].join('\n');
}

/**
 * Resolve the active guide-generation prompt template for a classification.
 * Prefers a classification-specific variant (e.g. RECOMP_ON_PROTOCOL) and
 * falls back to the default template (classification = null).
 */
async function getActiveGuidePromptTemplate(
  classification: z.infer<typeof guideClassificationSchema>
) {
  const variant = await prisma.promptTemplate.findFirst({
    where: {
      section_type: GUIDE_GENERATION_PROMPT_SECTION,
      classification,
      active: true,
    },
    orderBy: { version: 'desc' },
    select: { id: true, version: true, content: true },
  });

  if (variant) {
    return variant;
  }

  return prisma.promptTemplate.findFirst({
    where: {
      section_type: GUIDE_GENERATION_PROMPT_SECTION,
      classification: null,
      active: true,
    },
    orderBy: { version: 'desc' },
    select: { id: true, version: true, content: true },
  });
}

async function persistGuideGenerationFailure({
  jobId,
  userId,
  intakeId,
  classification,
  durationMs,
  error,
  request,
  generated,
  validationResult,
}: {
  jobId: string;
  userId: string;
  intakeId: string;
  classification: z.infer<typeof guideClassificationSchema>;
  durationMs: number;
  error: unknown;
  request: NextRequest;
  generated?: {
    content: string;
    modelVersion: string;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    providerResponseId: string | null;
    stopReason: string | null;
    rawResponse: Record<string, unknown>;
  } | null;
  validationResult?: ReturnType<typeof validateGeneratedGuideContent> | null;
}) {
  const errorMessage =
    error instanceof Error ? error.message : 'Guide generation failed.';

  try {
    await prisma.guideGenerationJob.update({
      where: { id: jobId },
      data: {
        status: 'failed',
        model_version: generated?.modelVersion,
        raw_response: generated?.rawResponse as Prisma.InputJsonValue | undefined,
        parsed_content: generated?.content,
        validation_result: validationResult
          ? (validationResult as unknown as Prisma.InputJsonObject)
          : undefined,
        provider_response_id: generated?.providerResponseId || undefined,
        stop_reason: generated?.stopReason || undefined,
        input_tokens: generated?.inputTokens,
        output_tokens: generated?.outputTokens,
        total_tokens: generated?.totalTokens,
        error_message: errorMessage,
        completed_at: new Date(),
        duration_ms: durationMs,
      },
    });
  } catch (updateError) {
    logger.error(
      {
        error:
          updateError instanceof Error
            ? updateError.message
            : 'Unknown error',
        jobId,
      },
      'Failed to persist guide generation failure'
    );
  }

  await createAuditLog(
    userId,
    'GUIDE_GENERATION_FAILED',
    'guide_generation_job',
    jobId,
    {
      targetUserId: userId,
      intakeRecordId: intakeId,
      classification,
      durationMs,
      errorMessage,
      modelVersion: generated?.modelVersion,
      providerResponseId: generated?.providerResponseId,
      validationResult: validationResult || undefined,
    },
    request
  );

  logger.error(
    {
      userId,
      jobId,
      intakeId,
      classification,
      durationMs,
      error: errorMessage,
    },
    'Guide generation attempt failed'
  );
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

    let intake = selectedIntake as IntakeSnapshot | null;

    if (intake && intake.user_id !== user.id) {
      throw new NotFoundError('No saved intake was found for guide generation.');
    }

    if (!validation.data.intakeId && validation.data.draftData) {
      const draftContext = extractGuideGenerationContext(
        validation.data.draftData,
        validation.data.classification
      );
      const latestDraftData = validation.data.draftData as Prisma.InputJsonObject;
      const latestDraftSignature = serializeJsonForComparison(
        validation.data.draftData as Prisma.JsonValue
      );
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
    const persistedMacros = isGuideMacros(intake.macros) ? intake.macros : null;
    const macros =
      persistedMacros || deriveGuideMacros(context.classification, context.formData);

    if (!persistedMacros) {
      intake = await prisma.intakeRecord.update({
        where: { id: intake.id },
        data: {
          macros: macros as unknown as Prisma.InputJsonObject,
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

    const promptTemplate = await getActiveGuidePromptTemplate(
      context.classification
    );
    const promptArtifacts = buildGuideGenerationPrompt(
      {
        clientName: user.fullName,
        classification: context.classification,
        reasoning: context.reasoning,
        formData: context.formData,
        macros,
        manifest: context.manifest,
      },
      {
        systemPrompt: promptTemplate?.content,
        promptTemplateId: promptTemplate?.id || null,
        promptTemplateVersion: promptTemplate?.version ?? null,
      }
    );

    const compiledPrompt = compilePromptText(
      promptArtifacts.system,
      promptArtifacts.prompt
    );
    const startedAt = Date.now();
    const generationInputPayload = {
      request: {
        intakeId: validation.data.intakeId || null,
        classificationOverride: validation.data.classification || null,
        usedDraftData: Boolean(validation.data.draftData),
      },
      intake: {
        id: intake.id,
        version: intake.version,
        classification: context.classification,
        data: intake.data,
      },
      client: {
        id: user.id,
        name: user.fullName,
      },
      context: {
        reasoning: context.reasoning,
        formData: context.formData,
        manifest: context.manifest,
        macros,
      },
    };

    const generationJob = await prisma.guideGenerationJob.create({
      data: {
        user_id: user.id,
        intake_record_id: intake.id,
        prompt_template_id: promptTemplate?.id,
        status: 'processing',
        provider: 'anthropic',
        model_version: getAnthropicModel(),
        prompt_template_version: promptArtifacts.promptTemplateVersion ?? undefined,
        input_payload: generationInputPayload as unknown as Prisma.InputJsonObject,
        prompt_text: compiledPrompt,
        prompt_hash: promptArtifacts.promptHash,
        started_at: new Date(startedAt),
      },
      select: {
        id: true,
      },
    });

    let generated:
      | Awaited<ReturnType<typeof generateGuideWithClaude>>
      | null = null;
    let validationResult:
      | ReturnType<typeof validateGeneratedGuideContent>
      | null = null;

    try {
      // Locals keep TS narrowing inside the transaction closure below;
      // the outer lets feed persistGuideGenerationFailure on error.
      const generatedGuide = await generateGuideWithClaude(promptArtifacts);
      generated = generatedGuide;
      const guideValidation = validateGeneratedGuideContent(
        generatedGuide.content,
        context.manifest
      );
      validationResult = guideValidation;

      if (
        guideValidation.characterCount < 500 ||
        guideValidation.sectionHeadings.length === 0
      ) {
        throw new ValidationError(
          'Generated guide failed minimum validation checks.'
        );
      }

      const generationDurationMs = Date.now() - startedAt;

      const createdGuide = await prisma.$transaction(async (tx) => {
        const guide = await tx.guide.create({
          data: {
            user_id: user.id,
            intake_record_id: intake.id,
            classification: context.classification,
            status: 'draft',
            content: generatedGuide.content,
            macros: macros as unknown as Prisma.InputJsonObject,
            manifest: context.manifest as unknown as Prisma.InputJsonObject,
            model_version: generatedGuide.modelVersion,
            generation_duration_ms: generationDurationMs,
            total_tokens: generatedGuide.totalTokens,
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
            generation_job_id: generationJob.id,
            version: 1,
            content: generatedGuide.content,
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

        if (promotableStates.has(currentState?.client_lifecycle_state || null)) {
          await tx.user.update({
            where: { id: user.id },
            data: {
              client_lifecycle_state: 'guide_draft',
            },
          });
        }

        await tx.guideGenerationJob.update({
          where: { id: generationJob.id },
          data: {
            guide_id: guide.id,
            status: 'completed',
            model_version: generatedGuide.modelVersion,
            raw_response: generatedGuide.rawResponse as Prisma.InputJsonValue,
            parsed_content: generatedGuide.content,
            validation_result:
              guideValidation as unknown as Prisma.InputJsonObject,
            provider_response_id: generatedGuide.providerResponseId || undefined,
            stop_reason: generatedGuide.stopReason || undefined,
            input_tokens: generatedGuide.inputTokens,
            output_tokens: generatedGuide.outputTokens,
            total_tokens: generatedGuide.totalTokens,
            completed_at: new Date(),
            duration_ms: generationDurationMs,
          },
        });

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
          guideGenerationJobId: generationJob.id,
          classification: context.classification,
          generationDurationMs,
          modelVersion: generatedGuide.modelVersion,
          totalTokens: generatedGuide.totalTokens,
          promptTemplateVersion: promptArtifacts.promptTemplateVersion,
          validationPassed: guideValidation.passed,
          missingSectionCount: guideValidation.missingSectionHeadings.length,
        },
        request
      );

      logger.info(
        {
          userId: user.id,
          guideId: createdGuide.id,
          guideGenerationJobId: generationJob.id,
          classification: context.classification,
          generationDurationMs,
          modelVersion: generatedGuide.modelVersion,
        },
        'Guide generated through intelligence layer'
      );

      return apiResponse(
        {
          guide: createdGuide,
          created: true,
          generationJobId: generationJob.id,
        },
        201
      );
    } catch (error) {
      await persistGuideGenerationFailure({
        jobId: generationJob.id,
        userId: user.id,
        intakeId: intake.id,
        classification: context.classification,
        durationMs: Date.now() - startedAt,
        error,
        request,
        generated,
        validationResult,
      });

      throw error;
    }
  } catch (error) {
    return apiError(error);
  }
}
