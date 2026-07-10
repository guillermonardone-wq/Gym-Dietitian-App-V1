import { NextRequest } from 'next/server';
import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '@/lib/db';
import {
  requireAuth,
  apiResponse,
  apiError,
  createAuditLog,
} from '@/lib/api/helpers';
import { ForbiddenError, NotFoundError } from '@/lib/errors';
import { classifyClient } from '@/lib/modules/classification/engine';
import { bridgeIntakeToClassificationInput } from '@/lib/modules/intake/classification-bridge';
import type { IntakeData } from '@/lib/modules/intake/types';
import { transition } from '@/lib/modules/lifecycle/machine';
import { ClientLifecycleState } from '@/lib/modules/lifecycle/types';
import { eventEmitter, createEvent } from '@/lib/modules/events/emitter';
import { EventType } from '@/lib/modules/events/types';
import { registerEventSubscribers } from '@/lib/modules/events/subscribers';
import logger from '@/lib/logger';

/**
 * POST /api/clients/[id]/intake/submit
 * Finalize a client's intake: classify, compose the pipeline-ready payload,
 * transition the lifecycle via the state machine, audit, and emit the
 * intake_submitted event that notifies Sandra.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request);
    const clientId = params.id;

    if (user.role !== UserRole.ADMIN && user.id !== clientId) {
      throw new ForbiddenError('You cannot submit intake for this client');
    }

    const intake = await prisma.intakeRecord.findFirst({
      where: { user_id: clientId },
      orderBy: { version: 'desc' },
    });
    if (!intake) {
      throw new NotFoundError('No intake record to submit');
    }

    const sectionData = (intake.data ?? {}) as IntakeData;

    // Build the classification input (medication section drives GLP-1) and
    // classify deterministically.
    const classificationInput = bridgeIntakeToClassificationInput(sectionData);
    const classification = classifyClient(classificationInput);

    // Compose the pipeline-ready payload: keep the 7-section + medication data
    // and add the nutrition-type-quiz shape the generation pipeline consumes.
    const composedData = {
      ...sectionData,
      type: 'nutrition-type-quiz',
      nutritionTypeQuiz: {
        formData: classificationInput,
        result: null,
      },
      medication: sectionData.medication ?? { onGlp1: false },
    };

    const submitted = await prisma.intakeRecord.update({
      where: { id: intake.id },
      data: {
        data: composedData as unknown as Prisma.InputJsonObject,
        classification: classification.classification,
        submitted_at: new Date(),
      },
      select: { id: true, version: true, classification: true },
    });

    // Lifecycle: intake_started -> intake_complete via the state machine.
    const currentUser = await prisma.user.findUnique({
      where: { id: clientId },
      select: { client_lifecycle_state: true },
    });
    if (
      currentUser?.client_lifecycle_state === ClientLifecycleState.INTAKE_STARTED
    ) {
      await transition(
        clientId,
        ClientLifecycleState.INTAKE_COMPLETE,
        user.id,
        'Intake submitted'
      );
    }

    await createAuditLog(
      user.id,
      'INTAKE_SUBMITTED',
      'intake_record',
      submitted.id,
      {
        clientId,
        version: submitted.version,
        classification: submitted.classification,
        reviewFlags: classification.reviewFlags,
      },
      request
    );

    // Notify Sandra via the event system (stub subscriber logs for now).
    registerEventSubscribers();
    await eventEmitter.emit(
      createEvent(EventType.INTAKE_SUBMITTED, user.id, clientId, {
        user_id: clientId,
        intake_record_id: submitted.id,
        version: submitted.version,
        classification: submitted.classification ?? undefined,
      })
    );

    logger.info(
      {
        userId: user.id,
        clientId,
        intakeId: submitted.id,
        classification: submitted.classification,
      },
      'Intake submitted'
    );

    return apiResponse(
      {
        intakeId: submitted.id,
        classification: submitted.classification,
        reviewFlags: classification.reviewFlags,
      },
      200
    );
  } catch (error) {
    return apiError(error);
  }
}
