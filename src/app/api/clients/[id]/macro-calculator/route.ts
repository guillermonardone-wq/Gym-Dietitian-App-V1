import { NextRequest } from 'next/server';
import { Prisma, UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  apiError,
  apiResponse,
  createAuditLog,
  requireAuth,
  validateRequest,
} from '@/lib/api/helpers';
import { ForbiddenError } from '@/lib/errors';
import logger from '@/lib/logger';
import {
  MacroInputSchema,
  MacroResultSchema,
  type MacroInput,
  type MacroResult,
} from '@/lib/modules/macros/types';

type MacroCalculatorPayload = {
  type?: unknown;
  macroCalculator?: {
    formData?: MacroInput;
    result?: MacroResult;
    calculatedAt?: string;
  };
};

function canAccessClient(requestUserId: string, requestUserRole: UserRole, clientId: string) {
  return requestUserRole === UserRole.ADMIN || requestUserId === clientId;
}

function mapMacroCalculationRecord(record: {
  id: string;
  version: number;
  data: Prisma.JsonValue;
  created_at: Date;
}) {
  const payload = record.data as MacroCalculatorPayload;

  if (payload.type !== 'macro-calculator' || !payload.macroCalculator) {
    return null;
  }

  const parsed = z
    .object({
      formData: MacroInputSchema,
      result: MacroResultSchema,
      calculatedAt: z.string().datetime().optional(),
    })
    .safeParse(payload.macroCalculator);

  if (!parsed.success) {
    return null;
  }

  return {
    id: record.id,
    version: record.version,
    createdAt: record.created_at.toISOString(),
    calculatedAt: parsed.data.calculatedAt || record.created_at.toISOString(),
    formData: parsed.data.formData,
    result: parsed.data.result,
  };
}

const saveMacroCalculationSchema = z.object({
  formData: MacroInputSchema,
  result: MacroResultSchema,
});

/**
 * GET /api/clients/[id]/macro-calculator
 * Return recent saved macro calculator snapshots for a client.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request);
    const clientId = params.id;

    if (!canAccessClient(user.id, user.role, clientId)) {
      throw new ForbiddenError('You do not have access to these macro saves');
    }

    const records = await prisma.intakeRecord.findMany({
      where: { user_id: clientId },
      orderBy: [{ created_at: 'desc' }, { version: 'desc' }],
      select: {
        id: true,
        version: true,
        data: true,
        created_at: true,
      },
    });

    const calculations = records
      .map(mapMacroCalculationRecord)
      .filter((record): record is NonNullable<typeof record> => Boolean(record))
      .slice(0, 8);

    return apiResponse({ calculations }, 200);
  } catch (error) {
    return apiError(error);
  }
}

/**
 * POST /api/clients/[id]/macro-calculator
 * Save a macro calculator snapshot for a client.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request);
    const clientId = params.id;

    if (!canAccessClient(user.id, user.role, clientId)) {
      throw new ForbiddenError('You cannot save macro calculations for this client');
    }

    const body = await request.json();
    const validation = validateRequest(body, saveMacroCalculationSchema);

    if (!validation.success) {
      return apiError(validation.error);
    }

    const { formData, result } = validation.data;
    const savedAt = new Date();

    const lastVersion = await prisma.intakeRecord.findFirst({
      where: { user_id: clientId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    const nextVersion = (lastVersion?.version || 0) + 1;

    const createdRecord = await prisma.intakeRecord.create({
      data: {
        user_id: clientId,
        version: nextVersion,
        data: {
          type: 'macro-calculator',
          macroCalculator: {
            formData,
            result,
            calculatedAt: savedAt.toISOString(),
          },
        } as Prisma.InputJsonObject,
        macros: {
          dailyCalories: result.target_calories,
          proteinG: result.protein_grams,
          carbsG: result.carb_grams,
          fatG: result.fat_grams,
        } as Prisma.InputJsonObject,
        submitted_at: savedAt,
      },
      select: {
        id: true,
        version: true,
        data: true,
        created_at: true,
      },
    });

    await createAuditLog(
      user.id,
      'MACRO_CALCULATOR_SAVED',
      'intake_record',
      createdRecord.id,
      {
        clientId,
        version: nextVersion,
        targetCalories: result.target_calories,
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        clientId,
        intakeId: createdRecord.id,
        version: nextVersion,
      },
      'Macro calculator snapshot saved'
    );

    return apiResponse(
      { savedCalculation: mapMacroCalculationRecord(createdRecord) },
      201
    );
  } catch (error) {
    return apiError(error);
  }
}
