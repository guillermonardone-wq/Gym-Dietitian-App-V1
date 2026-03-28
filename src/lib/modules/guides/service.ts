import { GuideStatus } from '@prisma/client';
import { prisma as db } from '@/lib/db';
import { getGuideManifest } from './manifest';
import type {
  CreateGuideInput,
  GuideWithVersions,
  GuideVersion,
  LockGuideInput,
  QualityScores,
  ScoreGuideInput,
  UpdateGuideDraftInput,
} from './types';

export class GuideService {
  /**
   * Creates a new guide as draft with initial version
   */
  async createGuideDraft(input: CreateGuideInput): Promise<GuideWithVersions> {
    const manifest = getGuideManifest(input.classification);

    // Create guide and its first version in a transaction
    const guide = await db.guide.create({
      data: {
        userId: input.userId,
        intakeRecordId: input.intakeRecordId,
        classification: input.classification,
        status: GuideStatus.draft,
        content: input.content,
        macros: input.macros,
        manifest: manifest,
        modelVersion: input.modelVersion,
        generationDurationMs: input.generationDurationMs,
        totalTokens: input.totalTokens,
        guideVersions: {
          create: {
            version: 1,
            content: input.content,
            macros: input.macros,
            status: GuideStatus.draft,
            createdBy: input.userId,
          },
        },
      },
      include: {
        guideVersions: {
          orderBy: { version: 'asc' },
        },
      },
    });

    return this.formatGuideWithVersions(guide);
  }

  /**
   * Retrieves a guide with its current version
   */
  async getGuide(guideId: string): Promise<GuideWithVersions | null> {
    const guide = await db.guide.findUnique({
      where: { id: guideId },
      include: {
        guideVersions: {
          orderBy: { version: 'asc' },
        },
      },
    });

    if (!guide) return null;
    return this.formatGuideWithVersions(guide);
  }

  /**
   * Retrieves all guides for a user
   */
  async getGuidesByUser(userId: string): Promise<GuideWithVersions[]> {
    const guides = await db.guide.findMany({
      where: { userId },
      include: {
        guideVersions: {
          orderBy: { version: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return guides.map((guide) => this.formatGuideWithVersions(guide));
  }

  /**
   * Retrieves version history for a guide
   */
  async getGuideVersions(guideId: string): Promise<GuideVersion[]> {
    const versions = await db.guideVersion.findMany({
      where: { guideId },
      orderBy: { version: 'asc' },
    });

    return versions.map((v) => ({
      id: v.id,
      guideId: v.guideId,
      version: v.version,
      content: v.content,
      macros: v.macros as unknown as Record<string, number>,
      status: v.status,
      createdBy: v.createdBy,
      createdAt: v.createdAt,
    }));
  }

  /**
   * Updates draft guide content and creates new version
   * Only works if guide status is 'draft'
   */
  async updateGuideDraft(input: UpdateGuideDraftInput): Promise<GuideWithVersions> {
    const guide = await db.guide.findUnique({
      where: { id: input.guideId },
      include: {
        guideVersions: {
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
    });

    if (!guide) {
      throw new Error(`Guide not found: ${input.guideId}`);
    }

    if (guide.status !== GuideStatus.draft) {
      throw new Error(`Cannot update guide with status: ${guide.status}`);
    }

    const nextVersion = (guide.guideVersions[0]?.version ?? 0) + 1;
    const macros = input.macros ?? (guide.macros as unknown as Record<string, number>);

    const updated = await db.guide.update({
      where: { id: input.guideId },
      data: {
        content: input.content,
        macros,
        updatedAt: new Date(),
        guideVersions: {
          create: {
            version: nextVersion,
            content: input.content,
            macros,
            status: GuideStatus.draft,
            createdBy: guide.userId,
          },
        },
      },
      include: {
        guideVersions: {
          orderBy: { version: 'asc' },
        },
      },
    });

    return this.formatGuideWithVersions(updated);
  }

  /**
   * Locks a guide - irreversible operation
   * Transitions to locked status and creates locked version
   */
  async lockGuide(input: LockGuideInput): Promise<GuideWithVersions> {
    const guide = await db.guide.findUnique({
      where: { id: input.guideId },
      include: {
        guideVersions: {
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
    });

    if (!guide) {
      throw new Error(`Guide not found: ${input.guideId}`);
    }

    const nextVersion = (guide.guideVersions[0]?.version ?? 0) + 1;

    const locked = await db.guide.update({
      where: { id: input.guideId },
      data: {
        status: GuideStatus.locked,
        lockedAt: new Date(),
        lockedBy: input.lockedBy,
        updatedAt: new Date(),
        guideVersions: {
          create: {
            version: nextVersion,
            content: guide.content,
            macros: guide.macros,
            status: GuideStatus.locked,
            createdBy: input.lockedBy,
          },
        },
      },
      include: {
        guideVersions: {
          orderBy: { version: 'asc' },
        },
      },
    });

    return this.formatGuideWithVersions(locked);
  }

  /**
   * Scores a guide version for quality assurance
   */
  async scoreGuide(input: ScoreGuideInput): Promise<void> {
    await db.guideQualityScore.create({
      data: {
        guideId: input.guideId,
        guideVersionId: input.guideVersionId,
        scoredBy: input.scoredBy,
        macroAccuracy: input.scores.macroAccuracy,
        clinicalCorrectness: input.scores.clinicalCorrectness,
        voiceMatch: input.scores.voiceMatch,
        completeness: input.scores.completeness,
        actionability: input.scores.actionability,
        notes: input.scores.notes,
      },
    });
  }

  /**
   * Helper to format raw guide data to typed response
   */
  private formatGuideWithVersions(guide: any): GuideWithVersions {
    return {
      id: guide.id,
      userId: guide.userId,
      intakeRecordId: guide.intakeRecordId,
      classification: guide.classification,
      status: guide.status,
      content: guide.content,
      macros: guide.macros as unknown as Record<string, number>,
      manifest: guide.manifest as unknown as Record<string, unknown>,
      modelVersion: guide.modelVersion,
      generationDurationMs: guide.generationDurationMs,
      totalTokens: guide.totalTokens,
      lockedAt: guide.lockedAt,
      lockedBy: guide.lockedBy,
      createdAt: guide.createdAt,
      updatedAt: guide.updatedAt,
      versions: guide.guideVersions.map((v: any) => ({
        id: v.id,
        guideId: v.guideId,
        version: v.version,
        content: v.content,
        macros: v.macros as unknown as Record<string, number>,
        status: v.status,
        createdBy: v.createdBy,
        createdAt: v.createdAt,
      })),
    };
  }
}

export const guideService = new GuideService();
