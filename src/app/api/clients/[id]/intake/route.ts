import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  requireAuth,
  apiResponse,
  apiError,
  createAuditLog,
  validateRequest,
} from '@/lib/api/helpers';
import { ForbiddenError, NotFoundError } from '@/lib/errors';
import { Prisma, UserRole } from '@prisma/client';
import logger from '@/lib/logger';

/**
 * GET /api/clients/[id]/intake
 * Get intake data for a client (admin or client's own data)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request);
    const clientId = params.id;

    // Check access: admin can see any, client can only see their own
    if (user.role !== UserRole.ADMIN && user.id !== clientId) {
      throw new ForbiddenError('You do not have access to this intake data');
    }

    // Get latest intake record
    const intake = await prisma.intakeRecord.findFirst({
      where: { user_id: clientId },
      orderBy: { version: 'desc' },
      select: {
        id: true,
        version: true,
        data: true,
        classification: true,
        macros: true,
        submitted_at: true,
        created_at: true,
        updated_at: true,
      },
      take: 1,
    });

    if (!intake) {
      throw new NotFoundError('No intake record found');
    }

    // Create audit log for PHI access if admin
    if (user.role === UserRole.ADMIN) {
      await createAuditLog(
        user.id,
        'PHI_ACCESS',
        'intake_record',
        intake.id,
        {
          action: 'viewed_intake',
          clientId,
        },
        request
      );
    }

    logger.info(
      {
        userId: user.id,
        clientId,
        intakeId: intake.id,
        isAdmin: user.role === UserRole.ADMIN,
      },
      'Intake data retrieved'
    );

    return apiResponse(intake, 200);
  } catch (error) {
    return apiError(error);
  }
}

/**
 * POST /api/clients/[id]/intake
 * Create new intake record (admin or client's own)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request);
    const clientId = params.id;

    // Check access: admin can create for any, client can only create their own
    if (user.role !== UserRole.ADMIN && user.id !== clientId) {
      throw new ForbiddenError('You cannot create intake for this client');
    }

    const body = await request.json();

    // Validate request body
    const createIntakeSchema = z.object({
      data: z.record(z.string(), z.unknown()),
      classification: z
        .enum(['STANDARD_BODY_RECOMP', 'ADVANCED_CARB_CYCLING', 'CLINICAL_ANTI_INFLAMMATORY'])
        .optional(),
      macros: z.record(z.string(), z.unknown()).optional(),
    });

    const validation = validateRequest(body, createIntakeSchema);
    if (!validation.success) {
      return apiError(validation.error);
    }

    const { data, classification, macros } = validation.data;

    // Get the next version number
    const lastVersion = await prisma.intakeRecord.findFirst({
      where: { user_id: clientId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    const nextVersion = (lastVersion?.version || 0) + 1;

    // Create intake record
    const newIntake = await prisma.intakeRecord.create({
      data: {
        user_id: clientId,
        version: nextVersion,
        data: data as Prisma.InputJsonObject,
        classification: classification || undefined,
        macros: (macros as Prisma.InputJsonObject | undefined) || undefined,
      },
      select: {
        id: true,
        version: true,
        data: true,
        classification: true,
        macros: true,
        created_at: true,
        updated_at: true,
      },
    });

    // Create audit log
    await createAuditLog(
      user.id,
      'INTAKE_CREATED',
      'intake_record',
      newIntake.id,
      {
        clientId,
        version: nextVersion,
        createdByAdmin: user.role === UserRole.ADMIN,
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        clientId,
        intakeId: newIntake.id,
        version: nextVersion,
      },
      'Intake record created'
    );

    return apiResponse(newIntake, 201);
  } catch (error) {
    return apiError(error);
  }
}

/**
 * PATCH /api/clients/[id]/intake
 * Update intake data (auto-save endpoint)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request);
    const clientId = params.id;

    // Check access: admin can update any, client can only update their own
    if (user.role !== UserRole.ADMIN && user.id !== clientId) {
      throw new ForbiddenError('You cannot update intake for this client');
    }

    const body = await request.json();

    // Validate request body
    const updateIntakeSchema = z.object({
      intakeId: z.string().uuid(),
      data: z.record(z.string(), z.unknown()).optional(),
      classification: z
        .enum(['STANDARD_BODY_RECOMP', 'ADVANCED_CARB_CYCLING', 'CLINICAL_ANTI_INFLAMMATORY'])
        .optional(),
      macros: z.record(z.string(), z.unknown()).optional(),
    });

    const validation = validateRequest(body, updateIntakeSchema);
    if (!validation.success) {
      return apiError(validation.error);
    }

    const { intakeId, data, classification, macros } = validation.data;

    // Verify intake exists and belongs to client
    const intake = await prisma.intakeRecord.findUnique({
      where: { id: intakeId },
    });

    if (!intake || intake.user_id !== clientId) {
      throw new NotFoundError('Intake record not found');
    }

    // Update intake record
    const updateData: Prisma.IntakeRecordUpdateInput = {};
    if (data) updateData.data = data as Prisma.InputJsonObject;
    if (classification) updateData.classification = classification;
    if (macros) updateData.macros = macros as Prisma.InputJsonObject;

    const updated = await prisma.intakeRecord.update({
      where: { id: intakeId },
      data: updateData,
      select: {
        id: true,
        version: true,
        data: true,
        classification: true,
        macros: true,
        updated_at: true,
      },
    });

    // Create audit log
    await createAuditLog(
      user.id,
      'INTAKE_UPDATED',
      'intake_record',
      intakeId,
      {
        clientId,
        updatedFields: Object.keys(updateData),
        isAutoSave: true,
      },
      request
    );

    logger.info(
      {
        userId: user.id,
        clientId,
        intakeId,
      },
      'Intake record updated'
    );

    return apiResponse(updated, 200);
  } catch (error) {
    return apiError(error);
  }
}
