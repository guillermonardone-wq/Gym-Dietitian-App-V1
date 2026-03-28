import { ClassificationType } from '@prisma/client';
import { ValidationError } from '@/lib/errors';
import { classifyClient } from '@/lib/modules/classification/engine';
import {
  ClassificationInput,
  ClassificationResult,
  SymptomRating,
  TrainingSplit,
} from '@/lib/modules/classification/types';
import { getGuideManifest } from '@/lib/modules/guides/manifest';
import type { GuideMacros, GuideManifest } from '@/lib/modules/guides/types';
import { createClaudeTextCompletion } from './claude';

type SavedQuizPayload = {
  type?: unknown;
  nutritionTypeQuiz?: {
    formData?: Partial<ClassificationInput>;
    result?: ClassificationResult | null;
  };
};

export type GuideGenerationRequest = {
  clientName: string;
  classification: ClassificationType;
  reasoning: string;
  formData: ClassificationInput;
  macros: GuideMacros;
  manifest: GuideManifest;
};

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

  const formData = normalizeClassificationInput(
    payload.nutritionTypeQuiz?.formData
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

  const baselineCalories =
    classification === ClassificationType.ADVANCED_CARB_CYCLING
      ? 2350 + trainingFrequency * 110
      : classification === ClassificationType.CLINICAL_ANTI_INFLAMMATORY
        ? 2100 + trainingFrequency * 75
        : 2200 + trainingFrequency * 90;

  const proteinG =
    classification === ClassificationType.ADVANCED_CARB_CYCLING
      ? 185
      : classification === ClassificationType.CLINICAL_ANTI_INFLAMMATORY
        ? 170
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

export async function generateGuideWithClaude(
  input: GuideGenerationRequest
): Promise<{
  content: string;
  modelVersion: string;
  totalTokens: number;
}> {
  const system = `You are the intelligence layer for The Gym Dietitian. Write a highly practical personalized nutrition guide for a single client. Keep the voice direct, supportive, and specific. Do not mention AI, prompts, or internal reasoning. Use the provided manifest section titles in order. Output clean Markdown with one level-2 heading for each section. Keep the full guide concise and useful, roughly 900 to 1200 words total. Every section should contain concrete actions, examples, and where relevant, food ideas, meal timing, and adherence guidance.`;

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
    '- For the "Checklist & Macros" section, include the starter macro targets in bullet form.',
    '- Make meal-builder sections concrete with example meal combinations.',
    '- If the classification is clinical anti-inflammatory, emphasize symptom reduction, elimination strategy, and reintroduction structure.',
    '- If the classification is advanced carb cycling, clearly distinguish high, medium, and low day fueling logic.',
    '- Finish with an actionable contact/next-step section.',
    '- Keep each section focused and avoid repeating the same macro advice in multiple sections.',
  ].join('\n\n');

  const result = await createClaudeTextCompletion({
    system,
    prompt,
    maxTokens: 2200,
  });

  return {
    content: result.text,
    modelVersion: result.model,
    totalTokens: result.inputTokens + result.outputTokens,
  };
}
