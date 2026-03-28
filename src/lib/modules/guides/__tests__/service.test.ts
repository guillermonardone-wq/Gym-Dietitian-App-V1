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

describe('GuideService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createGuideDraft', () => {
    it('creates a guide with initial version', async () => {
      const mockGuide = {
        id: 'guide-1',
        userId: 'user-1',
        intakeRecordId: 'intake-1',
        classification: 'STANDARD_BODY_RECOMP',
        status: GuideStatus.draft,
        content: 'Guide content',
        macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
        manifest: { classification: 'STANDARD_BODY_RECOMP', sections: [] },
        modelVersion: 'gpt-4',
        generationDurationMs: 5000,
        totalTokens: 2000,
        lockedAt: null,
        lockedBy: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        guideVersions: [
          {
            id: 'version-1',
            guideId: 'guide-1',
            version: 1,
            content: 'Guide content',
            macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
            status: GuideStatus.draft,
            createdBy: 'user-1',
            createdAt: new Date(),
          },
        ],
      };

      (db.guide.create as jest.Mock).mockResolvedValue(mockGuide);

      const result = await guideService.createGuideDraft({
        userId: 'user-1',
        intakeRecordId: 'intake-1',
        classification: 'STANDARD_BODY_RECOMP',
        macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
        content: 'Guide content',
        manifest: { classification: 'STANDARD_BODY_RECOMP', sections: [] },
        modelVersion: 'gpt-4',
        generationDurationMs: 5000,
        totalTokens: 2000,
      });

      expect(result.id).toBe('guide-1');
      expect(result.status).toBe(GuideStatus.draft);
      expect(result.versions).toHaveLength(1);
      expect(result.versions[0].version).toBe(1);
    });
  });

  describe('getGuide', () => {
    it('returns guide with all versions', async () => {
      const mockGuide = {
        id: 'guide-1',
        userId: 'user-1',
        intakeRecordId: 'intake-1',
        classification: 'STANDARD_BODY_RECOMP',
        status: GuideStatus.draft,
        content: 'Guide content',
        macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
        manifest: { classification: 'STANDARD_BODY_RECOMP', sections: [] },
        modelVersion: 'gpt-4',
        generationDurationMs: 5000,
        totalTokens: 2000,
        lockedAt: null,
        lockedBy: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        guideVersions: [
          {
            id: 'version-1',
            guideId: 'guide-1',
            version: 1,
            content: 'Guide content v1',
            macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
            status: GuideStatus.draft,
            createdBy: 'user-1',
            createdAt: new Date(),
          },
          {
            id: 'version-2',
            guideId: 'guide-1',
            version: 2,
            content: 'Guide content v2',
            macros: { dailyCalories: 2600, proteinG: 210, carbsG: 260, fatG: 86 },
            status: GuideStatus.draft,
            createdBy: 'user-1',
            createdAt: new Date(),
          },
        ],
      };

      (db.guide.findUnique as jest.Mock).mockResolvedValue(mockGuide);

      const result = await guideService.getGuide('guide-1');

      expect(result).not.toBeNull();
      expect(result?.id).toBe('guide-1');
      expect(result?.versions).toHaveLength(2);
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
        {
          id: 'guide-1',
          userId: 'user-1',
          intakeRecordId: 'intake-1',
          classification: 'STANDARD_BODY_RECOMP',
          status: GuideStatus.draft,
          content: 'Content 1',
          macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
          manifest: { classification: 'STANDARD_BODY_RECOMP', sections: [] },
          modelVersion: 'gpt-4',
          generationDurationMs: 5000,
          totalTokens: 2000,
          lockedAt: null,
          lockedBy: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          guideVersions: [],
        },
        {
          id: 'guide-2',
          userId: 'user-1',
          intakeRecordId: 'intake-2',
          classification: 'ADVANCED_CARB_CYCLING',
          status: GuideStatus.locked,
          content: 'Content 2',
          macros: { dailyCalories: 2600, proteinG: 210, carbsG: 260, fatG: 86 },
          manifest: { classification: 'ADVANCED_CARB_CYCLING', sections: [] },
          modelVersion: 'gpt-4',
          generationDurationMs: 5000,
          totalTokens: 2000,
          lockedAt: new Date(),
          lockedBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          guideVersions: [],
        },
      ];

      (db.guide.findMany as jest.Mock).mockResolvedValue(mockGuides);

      const result = await guideService.getGuidesByUser('user-1');

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('guide-1');
      expect(result[1].id).toBe('guide-2');
    });
  });

  describe('lockGuide', () => {
    it('transitions guide to locked status', async () => {
      const mockGuide = {
        id: 'guide-1',
        userId: 'user-1',
        intakeRecordId: 'intake-1',
        classification: 'STANDARD_BODY_RECOMP',
        status: GuideStatus.draft,
        content: 'Guide content',
        macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
        manifest: { classification: 'STANDARD_BODY_RECOMP', sections: [] },
        modelVersion: 'gpt-4',
        generationDurationMs: 5000,
        totalTokens: 2000,
        lockedAt: null,
        lockedBy: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        guideVersions: [
          {
            id: 'version-1',
            guideId: 'guide-1',
            version: 1,
            content: 'Guide content',
            macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
            status: GuideStatus.draft,
            createdBy: 'user-1',
            createdAt: new Date(),
          },
        ],
      };

      const lockedGuide = {
        ...mockGuide,
        status: GuideStatus.locked,
        lockedAt: new Date(),
        lockedBy: 'admin-user',
        guideVersions: [
          mockGuide.guideVersions[0],
          {
            id: 'version-2',
            guideId: 'guide-1',
            version: 2,
            content: 'Guide content',
            macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
            status: GuideStatus.locked,
            createdBy: 'admin-user',
            createdAt: new Date(),
          },
        ],
      };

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
        guideId: 'guide-1',
        guideVersionId: 'version-1',
        scoredBy: 'admin-1',
        macroAccuracy: 9,
        clinicalCorrectness: 8,
        voiceMatch: 7,
        completeness: 9,
        actionability: 8,
        notes: 'Great guide',
        createdAt: new Date(),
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
    });
  });

  describe('updateGuideDraft', () => {
    it('updates content and creates new version', async () => {
      const mockGuide = {
        id: 'guide-1',
        userId: 'user-1',
        intakeRecordId: 'intake-1',
        classification: 'STANDARD_BODY_RECOMP',
        status: GuideStatus.draft,
        content: 'Original content',
        macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
        manifest: { classification: 'STANDARD_BODY_RECOMP', sections: [] },
        modelVersion: 'gpt-4',
        generationDurationMs: 5000,
        totalTokens: 2000,
        lockedAt: null,
        lockedBy: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        guideVersions: [
          {
            id: 'version-1',
            guideId: 'guide-1',
            version: 1,
            content: 'Original content',
            macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
            status: GuideStatus.draft,
            createdBy: 'user-1',
            createdAt: new Date(),
          },
        ],
      };

      const updatedGuide = {
        ...mockGuide,
        content: 'Updated content',
        guideVersions: [
          mockGuide.guideVersions[0],
          {
            id: 'version-2',
            guideId: 'guide-1',
            version: 2,
            content: 'Updated content',
            macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
            status: GuideStatus.draft,
            createdBy: 'user-1',
            createdAt: new Date(),
          },
        ],
      };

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
      const mockGuide = {
        id: 'guide-1',
        userId: 'user-1',
        intakeRecordId: 'intake-1',
        classification: 'STANDARD_BODY_RECOMP',
        status: GuideStatus.locked,
        content: 'Content',
        macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
        manifest: { classification: 'STANDARD_BODY_RECOMP', sections: [] },
        modelVersion: 'gpt-4',
        generationDurationMs: 5000,
        totalTokens: 2000,
        lockedAt: new Date(),
        lockedBy: 'admin',
        createdAt: new Date(),
        updatedAt: new Date(),
        guideVersions: [],
      };

      (db.guide.findUnique as jest.Mock).mockResolvedValue(mockGuide);

      await expect(
        guideService.updateGuideDraft({
          guideId: 'guide-1',
          content: 'New content',
        })
      ).rejects.toThrow('Cannot update guide with status');
    });
  });
});
