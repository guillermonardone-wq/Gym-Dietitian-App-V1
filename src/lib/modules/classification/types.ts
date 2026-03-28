import { z } from 'zod';

/**
 * Symptom rating scale for client intake
 */
export enum SymptomRating {
  NEVER = 'never',
  RARELY = 'rarely',
  SOMETIMES = 'sometimes',
  OFTEN = 'often',
  ALWAYS = 'always',
}

/**
 * Classification outcome types
 */
export enum ClassificationType {
  STANDARD_BODY_RECOMP = 'STANDARD_BODY_RECOMP',
  ADVANCED_CARB_CYCLING = 'ADVANCED_CARB_CYCLING',
  CLINICAL_ANTI_INFLAMMATORY = 'CLINICAL_ANTI_INFLAMMATORY',
}

/**
 * Training split types
 */
export enum TrainingSplit {
  PUSH_PULL_LEGS = 'push_pull_legs',
  UPPER_LOWER = 'upper_lower',
  BODY_PART_SPLIT = 'body_part_split',
  FULL_BODY = 'full_body',
  LINEAR_PERIODIZATION = 'linear_periodization',
  OTHER = 'other',
}

/**
 * GI symptom fields
 */
export type GISymptoms = {
  bloating: SymptomRating;
  gas: SymptomRating;
  diarrhea: SymptomRating;
  constipation: SymptomRating;
  acid_reflux: SymptomRating;
  nausea: SymptomRating;
  cramping: SymptomRating;
};

/**
 * Skin symptom fields
 */
export type SkinSymptoms = {
  acne: SymptomRating;
  eczema: SymptomRating;
  rosacea: SymptomRating;
  rashes: SymptomRating;
  dry_skin: SymptomRating;
};

/**
 * Joint/muscle symptom fields
 */
export type JointMuscleSymptoms = {
  unexplained_joint_pain: SymptomRating;
  chronic_headaches: SymptomRating;
};

/**
 * Input data for classification engine
 */
export type ClassificationInput = {
  // GI symptoms
  gi_symptoms: GISymptoms;

  // Skin symptoms
  skin_symptoms: SkinSymptoms;

  // Joint/muscle symptoms
  joint_muscle_symptoms: JointMuscleSymptoms;

  // Autoimmune conditions
  has_autoimmune: boolean;
  autoimmune_condition?: string;

  // Training data
  training_frequency: number; // days per week
  training_split: TrainingSplit;
  training_years: number;

  // Tracking comfort (1-5 scale)
  tracking_comfort: number;
};

/**
 * Output of classification engine
 */
export type ClassificationResult = {
  classification: ClassificationType;
  reasoning: string;
};

/**
 * Zod validation schema for GI symptoms
 */
export const GISymptomsSchema = z.object({
  bloating: z.nativeEnum(SymptomRating),
  gas: z.nativeEnum(SymptomRating),
  diarrhea: z.nativeEnum(SymptomRating),
  constipation: z.nativeEnum(SymptomRating),
  acid_reflux: z.nativeEnum(SymptomRating),
  nausea: z.nativeEnum(SymptomRating),
  cramping: z.nativeEnum(SymptomRating),
});

/**
 * Zod validation schema for skin symptoms
 */
export const SkinSymptomsSchema = z.object({
  acne: z.nativeEnum(SymptomRating),
  eczema: z.nativeEnum(SymptomRating),
  rosacea: z.nativeEnum(SymptomRating),
  rashes: z.nativeEnum(SymptomRating),
  dry_skin: z.nativeEnum(SymptomRating),
});

/**
 * Zod validation schema for joint/muscle symptoms
 */
export const JointMuscleSymptomsSchema = z.object({
  unexplained_joint_pain: z.nativeEnum(SymptomRating),
  chronic_headaches: z.nativeEnum(SymptomRating),
});

/**
 * Zod validation schema for classification input
 */
export const ClassificationInputSchema = z.object({
  gi_symptoms: GISymptomsSchema,
  skin_symptoms: SkinSymptomsSchema,
  joint_muscle_symptoms: JointMuscleSymptomsSchema,
  has_autoimmune: z.boolean(),
  autoimmune_condition: z.string().optional(),
  training_frequency: z.number().int().min(0).max(7),
  training_split: z.nativeEnum(TrainingSplit),
  training_years: z.number().min(0),
  tracking_comfort: z.number().int().min(1).max(5),
});
