import type { ClassificationType, GuideStatus } from '@prisma/client';

export interface GuideSection {
  id: string;
  title: string;
  content: string;
  order: number;
  classification: ClassificationType;
}

export interface GuideMacros {
  dailyCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface GuideManifest {
  classification: ClassificationType;
  sections: {
    id: string;
    title: string;
    order: number;
  }[];
}

export interface QualityScores {
  macroAccuracy: number;
  clinicalCorrectness: number;
  voiceMatch: number;
  completeness: number;
  actionability: number;
  notes?: string;
}

export interface GuideWithVersions {
  id: string;
  userId: string;
  intakeRecordId: string;
  classification: ClassificationType;
  status: GuideStatus;
  content: string;
  macros: GuideMacros;
  manifest: GuideManifest;
  modelVersion?: string;
  generationDurationMs?: number;
  totalTokens?: number;
  lockedAt?: Date;
  lockedBy?: string;
  createdAt: Date;
  updatedAt: Date;
  versions: GuideVersion[];
}

export interface GuideVersion {
  id: string;
  guideId: string;
  version: number;
  content: string;
  macros: GuideMacros;
  status: GuideStatus;
  createdBy: string;
  createdAt: Date;
}

export interface CreateGuideInput {
  userId: string;
  intakeRecordId: string;
  classification: ClassificationType;
  macros: GuideMacros;
  content: string;
  manifest: GuideManifest;
  modelVersion?: string;
  generationDurationMs?: number;
  totalTokens?: number;
}

export interface LockGuideInput {
  guideId: string;
  lockedBy: string;
}

export interface UpdateGuideDraftInput {
  guideId: string;
  content: string;
  macros?: GuideMacros;
}

export interface ScoreGuideInput {
  guideId: string;
  guideVersionId?: string;
  scoredBy: string;
  scores: QualityScores;
}
