import { createHash } from 'node:crypto';
import { ClassificationType } from '@prisma/client';
import { ValidationError } from '@/lib/errors';
import { classifyClient } from '@/lib/modules/classification/engine';
import {
  AppetiteSuppression,
  ClassificationInput,
  ClassificationResult,
  GLP1Medication,
  SymptomRating,
  TitrationStage,
  TrainingSplit,
} from '@/lib/modules/classification/types';
import { getGuideManifest } from '@/lib/modules/guides/manifest';
import type { GuideMacros, GuideManifest } from '@/lib/modules/guides/types';
import { createClaudeTextCompletion } from './claude';

// The intake's medication section (M2), stored alongside the quiz payload.
// camelCase to match the client-facing intake field names.
type IntakeMedicationSection = {
  onGlp1?: boolean;
  medicationName?: string;
  currentDose?: string;
  titrationStage?: string;
  prescriberSupervised?: boolean;
  weeksOnMedication?: number;
  appetiteSuppression?: string;
  bodyCompositionDataAvailable?: boolean;
};

type SavedQuizPayload = {
  type?: unknown;
  nutritionTypeQuiz?: {
    formData?: Partial<ClassificationInput>;
    result?: ClassificationResult | null;
  };
  medication?: IntakeMedicationSection;
};

/** Coerce a string to an enum value only if it is a member; otherwise undefined. */
function toEnum<T extends Record<string, string>>(
  enumObj: T,
  value: unknown
): T[keyof T] | undefined {
  if (typeof value !== 'string') return undefined;
  return (Object.values(enumObj) as string[]).includes(value)
    ? (value as T[keyof T])
    : undefined;
}

/**
 * Map the intake medication section onto the GLP-1 fields of a
 * ClassificationInput. Only sets fields the section provides; leaves the
 * rest untouched so a non-GLP-1 intake classifies exactly as before.
 */
function applyMedicationSection(
  formData: ClassificationInput,
  medication?: IntakeMedicationSection
): ClassificationInput {
  if (!medication || medication.onGlp1 === undefined) {
    return formData;
  }
  return {
    ...formData,
    glp1_active: medication.onGlp1,
    glp1_medication: toEnum(GLP1Medication, medication.medicationName),
    glp1_dose: medication.currentDose,
    glp1_titration_stage: toEnum(TitrationStage, medication.titrationStage),
    glp1_prescriber_supervised: medication.prescriberSupervised,
    glp1_weeks_on_medication: medication.weeksOnMedication,
    appetite_suppression: toEnum(AppetiteSuppression, medication.appetiteSuppression),
    body_composition_data_available: medication.bodyCompositionDataAvailable,
  };
}

export type GuideGenerationRequest = {
  clientName: string;
  classification: ClassificationType;
  reasoning: string;
  formData: ClassificationInput;
  macros: GuideMacros;
  manifest: GuideManifest;
};

export type GuidePromptArtifacts = {
  system: string;
  prompt: string;
  promptHash: string;
  promptTemplateId: string | null;
  promptTemplateVersion: number | null;
  maxTokens: number;
};

export type GuideValidationResult = {
  passed: boolean;
  sectionHeadings: string[];
  missingSectionHeadings: string[];
  unexpectedSectionHeadings: string[];
  characterCount: number;
  coverageRatio: number;
};

const DEFAULT_GUIDE_SYSTEM_PROMPT = `You are the intelligence layer for The Gym Dietitian. Write a highly practical personalized nutrition guide for a single client. Keep the voice direct, supportive, and specific. Do not mention AI, prompts, or internal reasoning. Use the provided manifest section titles in order. Output clean Markdown with one level-2 heading for each section. Keep the full guide concise and useful, roughly 900 to 1200 words total. Every section should contain concrete actions, examples, and where relevant, food ideas, meal timing, and adherence guidance.`;

function createDefaultClassificationInput(): ClassificationInput {
  return {
    gi_symptoms: {
      bloating: SymptomRating.NEVER,
      gas: SymptomRating.NEVER,
      diarrhea: SymptomRating.NEVER,
      constipation: SymptomRating.NEVER,
      acid_reflux: SymptomRating.NEVER,
      nausea: SymptomRating.NEVER,
      cramping: SymptomRating.NEVER,
    },
    skin_symptoms: {
      acne: SymptomRating.NEVER,
      eczema: SymptomRating.NEVER,
      rosacea: SymptomRating.NEVER,
      rashes: SymptomRating.NEVER,
      dry_skin: SymptomRating.NEVER,
    },
    joint_muscle_symptoms: {
      unexplained_joint_pain: SymptomRating.NEVER,
      chronic_headaches: SymptomRating.NEVER,
    },
    has_autoimmune: false,
    autoimmune_condition: undefined,
    training_frequency: 3,
    training_split: TrainingSplit.UPPER_LOWER,
    training_years: 2,
    tracking_comfort: 3,
  };
}

function normalizeClassificationInput(
  rawInput?: Partial<ClassificationInput>
): ClassificationInput {
  const defaults = createDefaultClassificationInput();

  return {
    ...defaults,
    ...rawInput,
    gi_symptoms: {
      ...defaults.gi_symptoms,
      ...(rawInput?.gi_symptoms || {}),
    },
    skin_symptoms: {
      ...defaults.skin_symptoms,
      ...(rawInput?.skin_symptoms || {}),
    },
    joint_muscle_symptoms: {
      ...defaults.joint_muscle_symptoms,
      ...(rawInput?.joint_muscle_symptoms || {}),
    },
  };
}

export function extractGuideGenerationContext(
  savedData: unknown,
  fallbackClassification?: ClassificationType | null
): {
  classification: ClassificationType;
  reasoning: string;
  formData: ClassificationInput;
  manifest: GuideManifest;
} {
  const payload = (savedData || {}) as SavedQuizPayload;

  if (payload.type !== 'nutrition-type-quiz' || !payload.nutritionTypeQuiz) {
    throw new ValidationError(
      'Complete the nutrition type workflow before generating a guide.'
    );
  }

  const formData = applyMedicationSection(
    normalizeClassificationInput(payload.nutritionTypeQuiz?.formData),
    payload.medication
  );
  const classified = payload.nutritionTypeQuiz?.result || classifyClient(formData);
  const classification = fallbackClassification || classified.classification;

  return {
    classification,
    reasoning: classified.reasoning,
    formData,
    manifest: getGuideManifest(classification),
  };
}

export function deriveGuideMacros(
  classification: ClassificationType,
  formData: ClassificationInput
): GuideMacros {
  const trainingFrequency = Math.max(0, Math.min(7, formData.training_frequency));

  // RECOMP_ON_PROTOCOL starter macros are deliberately protein-forward with a
  // conservative energy floor (appetite suppression drives the deficit; the
  // guide sets a floor, not a cut). These are STARTER targets shown pending a
  // full body-metrics review, where calcRecompOnProtocolMacros computes the
  // true 1.2-1.6 g/kg profile from the client's weight.
  const baselineCalories =
    classification === ClassificationType.ADVANCED_CARB_CYCLING
      ? 2350 + trainingFrequency * 110
      : classification === ClassificationType.CLINICAL_ANTI_INFLAMMATORY
        ? 2100 + trainingFrequency * 75
        : classification === ClassificationType.RECOMP_ON_PROTOCOL
          ? 1900 + trainingFrequency * 70
          : 2200 + trainingFrequency * 90;

  const proteinG =
    classification === ClassificationType.ADVANCED_CARB_CYCLING
      ? 185
      : classification === ClassificationType.CLINICAL_ANTI_INFLAMMATORY
        ? 170
        : classification === ClassificationType.RECOMP_ON_PROTOCOL
          ? 175
          : 165;

  const fatG =
    classification === ClassificationType.CLINICAL_ANTI_INFLAMMATORY ? 80 : 70;

  const carbsG = Math.max(
    120,
    Math.round((baselineCalories - proteinG * 4 - fatG * 9) / 4)
  );

  return {
    dailyCalories: baselineCalories,
    proteinG,
    carbsG,
    fatG,
  };
}

function formatSymptoms(
  symptoms: Record<string, SymptomRating>
): string[] {
  return Object.entries(symptoms).map(
    ([label, rating]) => `${label.replaceAll('_', ' ')}: ${rating}`
  );
}

export function buildGuideGenerationPrompt(
  input: GuideGenerationRequest,
  options?: {
    systemPrompt?: string;
    promptTemplateId?: string | null;
    promptTemplateVersion?: number | null;
  }
): GuidePromptArtifacts {
  const system = options?.systemPrompt?.trim() || DEFAULT_GUIDE_SYSTEM_PROMPT;
  const maxTokens =
    input.manifest.sections.length >= 24
      ? 3800
      : input.manifest.sections.length >= 16
        ? 3200
        : 2600;
  const prompt = [
    `Client name: ${input.clientName}`,
    `Classification: ${input.classification}`,
    `Classification reasoning: ${input.reasoning}`,
    `Starter macros: ${input.macros.dailyCalories} kcal, ${input.macros.proteinG}g protein, ${input.macros.carbsG}g carbs, ${input.macros.fatG}g fat`,
    'Important note: these macros are starter targets derived from quiz intake data and should be presented as a baseline pending a full body-metrics review.',
    `Training frequency: ${input.formData.training_frequency} days per week`,
    `Training split: ${input.formData.training_split}`,
    `Training years: ${input.formData.training_years}`,
    `Macro tracking comfort: ${input.formData.tracking_comfort} / 5`,
    `Autoimmune condition: ${
      input.formData.has_autoimmune
        ? input.formData.autoimmune_condition || 'yes'
        : 'no'
    }`,
    `GI symptoms:\n- ${formatSymptoms(input.formData.gi_symptoms).join('\n- ')}`,
    `Skin symptoms:\n- ${formatSymptoms(input.formData.skin_symptoms).join('\n- ')}`,
    `Joint and muscle symptoms:\n- ${formatSymptoms(
      input.formData.joint_muscle_symptoms
    ).join('\n- ')}`,
    `Guide sections in required order:\n${input.manifest.sections
      .map((section) => `${section.order}. ${section.title}`)
      .join('\n')}`,
    'Requirements:',
    '- Start with a short title line that uses the client name.',
    '- Include every manifest section exactly once, in order. If space is tight, keep sections concise instead of omitting them.',
    '- For the "Checklist & Macros" section, include the starter macro targets in bullet form.',
    '- Make meal-builder sections concrete with example meal combinations.',
    '- If the classification is clinical anti-inflammatory, emphasize symptom reduction, elimination strategy, and reintroduction structure.',
    '- If the classification is advanced carb cycling, clearly distinguish high, medium, and low day fueling logic.',
    '- Finish with an actionable contact/next-step section.',
    '- Keep each section focused and avoid repeating the same macro advice in multiple sections.',
  ].join('\n\n');

  const promptHash = createHash('sha256')
    .update(system)
    .update('\n\n')
    .update(prompt)
    .digest('hex');

  return {
    system,
    prompt,
    promptHash,
    promptTemplateId: options?.promptTemplateId || null,
    promptTemplateVersion: options?.promptTemplateVersion ?? null,
    maxTokens,
  };
}

function normalizeHeading(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function validateGeneratedGuideContent(
  content: string,
  manifest: GuideManifest
): GuideValidationResult {
  const sectionHeadings = Array.from(
    content.matchAll(/^##\s+(.+)$/gm),
    (match) => match[1].trim()
  );
  const actualHeadings = new Set(sectionHeadings.map(normalizeHeading));
  const expectedHeadings = manifest.sections.map((section) => section.title);
  const expectedHeadingSet = new Set(expectedHeadings.map(normalizeHeading));

  const missingSectionHeadings = expectedHeadings.filter(
    (heading) => !actualHeadings.has(normalizeHeading(heading))
  );
  const unexpectedSectionHeadings = sectionHeadings.filter(
    (heading) => !expectedHeadingSet.has(normalizeHeading(heading))
  );

  return {
    passed: missingSectionHeadings.length === 0,
    sectionHeadings,
    missingSectionHeadings,
    unexpectedSectionHeadings,
    characterCount: content.trim().length,
    coverageRatio:
      manifest.sections.length === 0
        ? 1
        : sectionHeadings.length / manifest.sections.length,
  };
}

export async function generateGuideWithClaude(
  promptArtifacts: GuidePromptArtifacts
): Promise<{
  content: string;
  modelVersion: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  providerResponseId: string | null;
  stopReason: string | null;
  rawResponse: Record<string, unknown>;
}> {
  const result = await createClaudeTextCompletion({
    system: promptArtifacts.system,
    prompt: promptArtifacts.prompt,
    maxTokens: promptArtifacts.maxTokens,
  });

  const content = result.text.trim();

  if (!content) {
    throw new ValidationError('Claude returned an empty guide.');
  }

  return {
    content,
    modelVersion: result.model,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    totalTokens: result.inputTokens + result.outputTokens,
    providerResponseId: result.providerResponseId,
    stopReason: result.stopReason,
    rawResponse: result.rawResponse,
  };
}
