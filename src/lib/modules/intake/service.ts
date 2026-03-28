import { prisma as db } from '@/lib/db';
import { validateIntakeSubmission, validateIntakeSection } from './validation';
import type { IntakeData, IntakeRecord, SubmitIntakeResult } from './types';

/**
 * Classification engine - determines classification based on intake data
 * This is a placeholder that should be replaced with actual classification logic
 */
async function classifyIntake(data: IntakeData): Promise<any> {
  // TODO: Implement actual classification logic based on intake data
  // For now, return a default classification
  return {
    classification: 'STANDARD_BODY_RECOMP',
    macros: {
      dailyCalories: 2500,
      proteinG: 200,
      carbsG: 250,
      fatG: 83,
    },
  };
}

export class IntakeService {
  /**
   * Creates a new intake record for a user
   */
  async createIntakeRecord(userId: string): Promise<IntakeRecord> {
    const record = await db.intakeRecord.create({
      data: {
        userId,
        version: 1,
        data: {},
      },
    });

    return this.formatIntakeRecord(record);
  }

  /**
   * Updates intake data with auto-save
   * Validates section before saving and increments version
   */
  async updateIntakeData(intakeId: string, data: Partial<IntakeData>): Promise<IntakeRecord> {
    const intake = await db.intakeRecord.findUnique({
      where: { id: intakeId },
    });

    if (!intake) {
      throw new Error(`Intake record not found: ${intakeId}`);
    }

    // Validate the data being updated
    const validationResult = validateIntakeSubmission(data);
    if (!validationResult.valid) {
      throw new Error(`Intake data validation failed: ${JSON.stringify(validationResult.errors)}`);
    }

    // Merge with existing data
    const mergedData = {
      ...(intake.data as IntakeData),
      ...data,
    };

    // Update record and increment version
    const updated = await db.intakeRecord.update({
      where: { id: intakeId },
      data: {
        data: mergedData,
        version: {
          increment: 1,
        },
        updatedAt: new Date(),
      },
    });

    return this.formatIntakeRecord(updated);
  }

  /**
   * Submits intake form
   * Runs classification and macro calculation
   * Marks record as submitted
   */
  async submitIntake(intakeId: string): Promise<SubmitIntakeResult> {
    const intake = await db.intakeRecord.findUnique({
      where: { id: intakeId },
    });

    if (!intake) {
      throw new Error(`Intake record not found: ${intakeId}`);
    }

    // Validate complete intake
    const validationResult = validateIntakeSubmission(intake.data);
    if (!validationResult.valid) {
      throw new Error(`Intake submission validation failed: ${JSON.stringify(validationResult.errors)}`);
    }

    // Classify intake and calculate macros
    const classificationResult = await classifyIntake(intake.data as IntakeData);

    // Update intake with classification and macros
    const updated = await db.intakeRecord.update({
      where: { id: intakeId },
      data: {
        classification: classificationResult.classification,
        macros: classificationResult.macros,
        submittedAt: new Date(),
        updatedAt: new Date(),
      },
    });

    return {
      intakeId: updated.id,
      classification: updated.classification!,
      macros: updated.macros as any,
    };
  }

  /**
   * Gets the most recent intake record for a user
   */
  async getLatestIntake(userId: string): Promise<IntakeRecord | null> {
    const record = await db.intakeRecord.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) return null;
    return this.formatIntakeRecord(record);
  }

  /**
   * Gets a specific intake record by ID
   */
  async getIntakeById(intakeId: string): Promise<IntakeRecord | null> {
    const record = await db.intakeRecord.findUnique({
      where: { id: intakeId },
    });

    if (!record) return null;
    return this.formatIntakeRecord(record);
  }

  /**
   * Gets all intake records for a user
   */
  async getIntakesByUser(userId: string): Promise<IntakeRecord[]> {
    const records = await db.intakeRecord.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return records.map((record) => this.formatIntakeRecord(record));
  }

  /**
   * Validates a specific section of intake data
   * Used in auto-save scenarios
   */
  validateSection(section: string, data: unknown): boolean {
    try {
      return validateIntakeSection(section, data);
    } catch {
      return false;
    }
  }

  /**
   * Helper to format raw intake record to typed response
   */
  private formatIntakeRecord(record: any): IntakeRecord {
    return {
      id: record.id,
      userId: record.userId,
      version: record.version,
      data: record.data as IntakeData,
      classification: record.classification,
      macros: record.macros,
      submittedAt: record.submittedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}

export const intakeService = new IntakeService();
