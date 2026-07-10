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
  RECOMP_ON_PROTOCOL = 'RECOMP_ON_PROTOCOL',
}

/**
 * GLP-1 receptor agonist medications (M2 RECOMP_ON_PROTOCOL track)
 */
export enum GLP1Medication {
  SEMAGLUTIDE = 'semaglutide',
  TIRZEPATIDE = 'tirzepatide',
  LIRAGLUTIDE = 'liraglutide',
  OTHER = 'other',
}

/**
 * Titration stage for a GLP-1 medication
 */
export enum TitrationStage {
  EARLY_TITRATION = 'early_titration',
  STABLE = 'stable',
  RECENTLY_INCREASED = 'recently_increased',
}

/**
 * Appetite suppression severity reported by a client on a GLP-1
 */
export enum AppetiteSuppression {
  MILD = 'mild',
  MODERATE = 'moderate',
  SEVERE = 'severe',
}

/**
 * Modifier flags that ride alongside a classification. Used when a secondary
 * condition (e.g. active GLP-1 use) must be recorded even though it does not
 * change the primary track (clinical takes precedence over on-protocol).
 */
export enum ClassificationModifier {
  GLP1_ON_PROTOCOL = 'glp1_on_protocol',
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

  // GLP-1 protocol data (M2 RECOMP_ON_PROTOCOL). All optional so the three
  // original tracks classify unchanged when a client is not on a GLP-1.
  glp1_active?: boolean;
  glp1_medication?: GLP1Medication;
  glp1_dose?: string;
  glp1_titration_stage?: TitrationStage;
  glp1_prescriber_supervised?: boolean;
  glp1_weeks_on_medication?: number;
  appetite_suppression?: AppetiteSuppression;
  body_composition_data_available?: boolean;
};

/**
 * Output of classification engine
 */
export type ClassificationResult = {
  classification: ClassificationType;
  reasoning: string;
  // Secondary flags recorded alongside the primary classification. Empty for
  // the common case; carries GLP1_ON_PROTOCOL when a clinical client is also
  // on a GLP-1 (clinical wins the track, the flag preserves the context).
  modifiers: ClassificationModifier[];
  // Non-fatal data-quality flags for Sandra to review (e.g. GLP-1 reported
  // but no medication/dose given, or unsupervised use).
  reviewFlags: string[];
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
  glp1_active: z.boolean().optional(),
  glp1_medication: z.nativeEnum(GLP1Medication).optional(),
  glp1_dose: z.string().optional(),
  glp1_titration_stage: z.nativeEnum(TitrationStage).optional(),
  glp1_prescriber_supervised: z.boolean().optional(),
  glp1_weeks_on_medication: z.number().min(0).optional(),
  appetite_suppression: z.nativeEnum(AppetiteSuppression).optional(),
  body_composition_data_available: z.boolean().optional(),
});
