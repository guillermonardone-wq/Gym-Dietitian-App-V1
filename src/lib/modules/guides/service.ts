import { GuideStatus, Prisma } from '@prisma/client';
import { prisma as db } from '@/lib/db';
import { getGuideManifest } from './manifest';
import type {
  CreateGuideInput,
  GuideWithVersions,
  GuideVersion,
  GuideMacros,
  GuideManifest,
  LockGuideInput,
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
        user_id: input.userId,
        intake_record_id: input.intakeRecordId,
        classification: input.classification,
        status: GuideStatus.draft,
        content: input.content,
        macros: input.macros as unknown as Prisma.InputJsonObject,
        manifest: manifest as unknown as Prisma.InputJsonObject,
        model_version: input.modelVersion,
        generation_duration_ms: input.generationDurationMs,
        total_tokens: input.totalTokens,
        guide_versions: {
          create: {
            version: 1,
            content: input.content,
            macros: input.macros as unknown as Prisma.InputJsonObject,
            status: GuideStatus.draft,
            created_by: input.userId,
          },
        },
      },
      include: {
        guide_versions: {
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
        guide_versions: {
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
      where: { user_id: userId },
      include: {
        guide_versions: {
          orderBy: { version: 'asc' },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return guides.map((guide) => this.formatGuideWithVersions(guide));
  }

  /**
   * Retrieves version history for a guide
   */
  async getGuideVersions(guideId: string): Promise<GuideVersion[]> {
    const versions = await db.guideVersion.findMany({
      where: { guide_id: guideId },
      orderBy: { version: 'asc' },
    });

    return versions.map((v) => this.formatGuideVersion(v));
  }

  /**
   * Updates draft guide content and creates new version
   * Only works if guide status is 'draft'
   */
  async updateGuideDraft(input: UpdateGuideDraftInput): Promise<GuideWithVersions> {
    const guide = await db.guide.findUnique({
      where: { id: input.guideId },
      include: {
        guide_versions: {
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

    const nextVersion = (guide.guide_versions[0]?.version ?? 0) + 1;
    const macros =
      input.macros ?? (guide.macros as unknown as Record<string, number>);

    const updated = await db.guide.update({
      where: { id: input.guideId },
      data: {
        content: input.content,
        macros: macros as unknown as Prisma.InputJsonObject,
        guide_versions: {
          create: {
            version: nextVersion,
            content: input.content,
            macros: macros as unknown as Prisma.InputJsonObject,
            status: GuideStatus.draft,
            created_by: guide.user_id,
          },
        },
      },
      include: {
        guide_versions: {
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
        guide_versions: {
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
    });

    if (!guide) {
      throw new Error(`Guide not found: ${input.guideId}`);
    }

    const nextVersion = (guide.guide_versions[0]?.version ?? 0) + 1;

    const locked = await db.guide.update({
      where: { id: input.guideId },
      data: {
        status: GuideStatus.locked,
        locked_at: new Date(),
        locked_by: input.lockedBy,
        guide_versions: {
          create: {
            version: nextVersion,
            content: guide.content,
            macros: guide.macros as Prisma.InputJsonValue,
            status: GuideStatus.locked,
            created_by: input.lockedBy,
          },
        },
      },
      include: {
        guide_versions: {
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
        guide_id: input.guideId,
        guide_version_id: input.guideVersionId,
        scored_by: input.scoredBy,
        macro_accuracy: input.scores.macroAccuracy,
        clinical_correctness: input.scores.clinicalCorrectness,
        voice_match: input.scores.voiceMatch,
        completeness: input.scores.completeness,
        actionability: input.scores.actionability,
        notes: input.scores.notes,
      },
    });
  }

  /**
   * Helper to format a raw guide version row to the typed response
   */
  private formatGuideVersion(v: any): GuideVersion {
    return {
      id: v.id,
      guideId: v.guide_id,
      version: v.version,
      content: v.content,
      macros: v.macros as unknown as GuideMacros,
      status: v.status,
      createdBy: v.created_by,
      createdAt: v.created_at,
    };
  }

  /**
   * Helper to format raw guide data to typed response
   */
  private formatGuideWithVersions(guide: any): GuideWithVersions {
    return {
      id: guide.id,
      userId: guide.user_id,
      intakeRecordId: guide.intake_record_id,
      classification: guide.classification,
      status: guide.status,
      content: guide.content,
      macros: guide.macros as unknown as GuideMacros,
      manifest: guide.manifest as unknown as GuideManifest,
      modelVersion: guide.model_version,
      generationDurationMs: guide.generation_duration_ms,
      totalTokens: guide.total_tokens,
      lockedAt: guide.locked_at,
      lockedBy: guide.locked_by,
      createdAt: guide.created_at,
      updatedAt: guide.updated_at,
      versions: (guide.guide_versions || []).map((v: any) =>
        this.formatGuideVersion(v)
      ),
    };
  }
}

export const guideService = new GuideService();
