import { guideService } from '../service';

// Define GuideStatus enum since Prisma types may not be available in tests
const GuideStatus = {
  draft: 'draft',
  locked: 'locked',
  archived: 'archived',
} as const;

// Mock the db module
jest.mock('@/lib/db', () => ({
  prisma: {
    guide: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    guideVersion: {
      findMany: jest.fn(),
    },
    guideQualityScore: {
      create: jest.fn(),
    },
  },
}));

import { prisma as db } from '@/lib/db';

// Mock the manifest
jest.mock('../manifest', () => ({
  getGuideManifest: jest.fn(() => ({
    classification: 'STANDARD_BODY_RECOMP',
    sections: [
      { id: 'cover', title: 'Cover', order: 1 },
      { id: 'roadmap', title: 'Roadmap', order: 2 },
    ],
  })),
}));

const MACROS = { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 };

// DB rows use the schema's snake_case column names
function makeVersionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'version-1',
    guide_id: 'guide-1',
    generation_job_id: null,
    version: 1,
    content: 'Guide content',
    macros: MACROS,
    status: GuideStatus.draft,
    created_by: 'user-1',
    created_at: new Date(),
    ...overrides,
  };
}

function makeGuideRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'guide-1',
    user_id: 'user-1',
    intake_record_id: 'intake-1',
    classification: 'STANDARD_BODY_RECOMP',
    status: GuideStatus.draft,
    content: 'Guide content',
    macros: MACROS,
    manifest: { classification: 'STANDARD_BODY_RECOMP', sections: [] },
    model_version: 'claude-fable-5',
    generation_duration_ms: 5000,
    total_tokens: 2000,
    locked_at: null,
    locked_by: null,
    created_at: new Date(),
    updated_at: new Date(),
    guide_versions: [makeVersionRow()],
    ...overrides,
  };
}

describe('GuideService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createGuideDraft', () => {
    it('creates a guide with initial version', async () => {
      (db.guide.create as jest.Mock).mockResolvedValue(makeGuideRow());

      const result = await guideService.createGuideDraft({
        userId: 'user-1',
        intakeRecordId: 'intake-1',
        classification: 'STANDARD_BODY_RECOMP',
        macros: MACROS,
        content: 'Guide content',
        manifest: { classification: 'STANDARD_BODY_RECOMP', sections: [] },
        modelVersion: 'claude-fable-5',
        generationDurationMs: 5000,
        totalTokens: 2000,
      });

      expect(result.id).toBe('guide-1');
      expect(result.status).toBe(GuideStatus.draft);
      expect(result.versions).toHaveLength(1);
      expect(result.versions[0].version).toBe(1);

      const createArgs = (db.guide.create as jest.Mock).mock.calls[0][0];
      expect(createArgs.data.user_id).toBe('user-1');
      expect(createArgs.data.intake_record_id).toBe('intake-1');
      expect(createArgs.data.guide_versions.create.created_by).toBe('user-1');
    });
  });

  describe('getGuide', () => {
    it('returns guide with all versions', async () => {
      (db.guide.findUnique as jest.Mock).mockResolvedValue(
        makeGuideRow({
          guide_versions: [
            makeVersionRow({ id: 'version-1', version: 1, content: 'Guide content v1' }),
            makeVersionRow({ id: 'version-2', version: 2, content: 'Guide content v2' }),
          ],
        })
      );

      const result = await guideService.getGuide('guide-1');

      expect(result).not.toBeNull();
      expect(result?.id).toBe('guide-1');
      expect(result?.userId).toBe('user-1');
      expect(result?.versions).toHaveLength(2);
      expect(result?.versions[0].guideId).toBe('guide-1');
    });

    it('returns null when guide not found', async () => {
      (db.guide.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await guideService.getGuide('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('getGuidesByUser', () => {
    it('returns all guides for a user', async () => {
      const mockGuides = [
        makeGuideRow({ id: 'guide-1', guide_versions: [] }),
        makeGuideRow({
          id: 'guide-2',
          intake_record_id: 'intake-2',
          classification: 'ADVANCED_CARB_CYCLING',
          status: GuideStatus.locked,
          locked_at: new Date(),
          locked_by: 'user-1',
          guide_versions: [],
        }),
      ];

      (db.guide.findMany as jest.Mock).mockResolvedValue(mockGuides);

      const result = await guideService.getGuidesByUser('user-1');

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('guide-1');
      expect(result[1].id).toBe('guide-2');

      const findArgs = (db.guide.findMany as jest.Mock).mock.calls[0][0];
      expect(findArgs.where.user_id).toBe('user-1');
    });
  });

  describe('lockGuide', () => {
    it('transitions guide to locked status', async () => {
      const mockGuide = makeGuideRow();
      const lockedGuide = makeGuideRow({
        status: GuideStatus.locked,
        locked_at: new Date(),
        locked_by: 'admin-user',
        guide_versions: [
          makeVersionRow(),
          makeVersionRow({
            id: 'version-2',
            version: 2,
            status: GuideStatus.locked,
            created_by: 'admin-user',
          }),
        ],
      });

      (db.guide.findUnique as jest.Mock).mockResolvedValue(mockGuide);
      (db.guide.update as jest.Mock).mockResolvedValue(lockedGuide);

      const result = await guideService.lockGuide({
        guideId: 'guide-1',
        lockedBy: 'admin-user',
      });

      expect(result.status).toBe(GuideStatus.locked);
      expect(result.lockedBy).toBe('admin-user');
      expect(result.versions).toHaveLength(2);
      expect(result.versions[1].status).toBe(GuideStatus.locked);
    });

    it('throws error when guide not found', async () => {
      (db.guide.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        guideService.lockGuide({
          guideId: 'nonexistent',
          lockedBy: 'admin-user',
        })
      ).rejects.toThrow('Guide not found');
    });
  });

  describe('scoreGuide', () => {
    it('creates quality score record', async () => {
      (db.guideQualityScore.create as jest.Mock).mockResolvedValue({
        id: 'score-1',
        guide_id: 'guide-1',
        guide_version_id: 'version-1',
        scored_by: 'admin-1',
        macro_accuracy: 9,
        clinical_correctness: 8,
        voice_match: 7,
        completeness: 9,
        actionability: 8,
        notes: 'Great guide',
        created_at: new Date(),
      });

      await guideService.scoreGuide({
        guideId: 'guide-1',
        guideVersionId: 'version-1',
        scoredBy: 'admin-1',
        scores: {
          macroAccuracy: 9,
          clinicalCorrectness: 8,
          voiceMatch: 7,
          completeness: 9,
          actionability: 8,
          notes: 'Great guide',
        },
      });

      expect(db.guideQualityScore.create).toHaveBeenCalled();
      const createArgs = (db.guideQualityScore.create as jest.Mock).mock.calls[0][0];
      expect(createArgs.data.guide_id).toBe('guide-1');
      expect(createArgs.data.macro_accuracy).toBe(9);
    });
  });

  describe('updateGuideDraft', () => {
    it('updates content and creates new version', async () => {
      const mockGuide = makeGuideRow({ content: 'Original content' });
      const updatedGuide = makeGuideRow({
        content: 'Updated content',
        guide_versions: [
          makeVersionRow({ content: 'Original content' }),
          makeVersionRow({ id: 'version-2', version: 2, content: 'Updated content' }),
        ],
      });

      (db.guide.findUnique as jest.Mock).mockResolvedValue(mockGuide);
      (db.guide.update as jest.Mock).mockResolvedValue(updatedGuide);

      const result = await guideService.updateGuideDraft({
        guideId: 'guide-1',
        content: 'Updated content',
      });

      expect(result.content).toBe('Updated content');
      expect(result.versions).toHaveLength(2);
    });

    it('throws error when guide is locked', async () => {
      (db.guide.findUnique as jest.Mock).mockResolvedValue(
        makeGuideRow({
          status: GuideStatus.locked,
          locked_at: new Date(),
          locked_by: 'admin',
          guide_versions: [],
        })
      );

      await expect(
        guideService.updateGuideDraft({
          guideId: 'guide-1',
          content: 'New content',
        })
      ).rejects.toThrow('Cannot update guide with status');
    });
  });
});
