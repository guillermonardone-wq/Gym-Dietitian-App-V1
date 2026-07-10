import { z } from 'zod';

// Section 1: Personal Info
export const personalInfoSchema = z.object({
  firstName: z.string().min(1, 'First name is required').optional(),
  lastName: z.string().min(1, 'Last name is required').optional(),
  dateOfBirth: z.string().datetime().optional(),
  sex: z.enum(['male', 'female', 'other']).optional(),
  height: z.string().optional(),
  weight: z.number().positive('Weight must be positive').optional(),
  heightUnit: z.enum(['ft', 'cm']).optional(),
  weightUnit: z.enum(['lbs', 'kg']).optional(),
});

export type PersonalInfoInput = z.infer<typeof personalInfoSchema>;

// Section 2: Health History
export const healthHistorySchema = z.object({
  conditions: z.array(z.string()).optional(),
  medications: z.array(z.string()).optional(),
  allergies: z.array(z.string()).optional(),
  surgeries: z.array(z.string()).optional(),
  familyHistory: z.string().optional(),
});

export type HealthHistoryInput = z.infer<typeof healthHistorySchema>;

// Section 3: Symptom Assessment
export const symptomSchema = z.object({
  name: z.string().min(1, 'Symptom name is required'),
  severity: z.number().min(0).max(10, 'Severity must be between 0 and 10'),
  frequency: z.string(),
});

export const symptomAssessmentSchema = z.object({
  symptoms: z.array(symptomSchema).optional(),
  notes: z.string().optional(),
});

export type SymptomAssessmentInput = z.infer<typeof symptomAssessmentSchema>;

// Section 4: Training Profile
export const trainingProfileSchema = z.object({
  frequency: z.string().optional(), // e.g., "4 days per week"
  type: z.array(z.string()).optional(), // e.g., ['strength', 'cardio']
  split: z.string().optional(), // e.g., 'upper_lower'
  yearsOfExperience: z.number().nonnegative().optional(),
  currentGoal: z.string().optional(),
  injuryHistory: z.string().optional(),
});

export type TrainingProfileInput = z.infer<typeof trainingProfileSchema>;

// Section 5: Nutrition History
export const nutritionHistorySchema = z.object({
  mealsPerDay: z.number().positive().optional(),
  waterIntakeOz: z.number().nonnegative().optional(),
  supplements: z.array(z.string()).optional(),
  dietaryRestrictions: z.array(z.string()).optional(),
  cuisinePreferences: z.array(z.string()).optional(),
});

export type NutritionHistoryInput = z.infer<typeof nutritionHistorySchema>;

// Section 6: Lifestyle
export const lifestyleSchema = z.object({
  occupation: z.string().optional(),
  hoursPerWeekWork: z.number().nonnegative().optional(),
  sleepHoursPerNight: z.number().nonnegative().max(24).optional(),
  stressLevel: z.enum(['low', 'moderate', 'high']).optional(),
  alcoholConsumption: z.string().optional(),
  smokerStatus: z.enum(['yes', 'no', 'former']).optional(),
});

export type LifestyleInput = z.infer<typeof lifestyleSchema>;

// Section 7: Goals
export const goalsSchema = z.object({
  primaryGoal: z.string().min(1, 'Primary goal is required').optional(),
  secondaryGoal: z.string().optional(),
  timeframe: z.string().optional(),
  barriers: z.array(z.string()).optional(),
  readinessLevel: z.enum(['low', 'moderate', 'high']).optional(),
  expectations: z.string().optional(),
});

export type GoalsInput = z.infer<typeof goalsSchema>;

// Section 8: Medication (GLP-1 protocol). Added in M2 for RECOMP_ON_PROTOCOL.
// All fields optional; a client not on a GLP-1 answers onGlp1: false.
export const medicationSchema = z.object({
  onGlp1: z.boolean().optional(),
  medicationName: z
    .enum(['semaglutide', 'tirzepatide', 'liraglutide', 'other'])
    .optional(),
  currentDose: z.string().optional(),
  titrationStage: z
    .enum(['early_titration', 'stable', 'recently_increased'])
    .optional(),
  prescriberSupervised: z.boolean().optional(),
  weeksOnMedication: z.number().nonnegative().optional(),
  appetiteSuppression: z.enum(['mild', 'moderate', 'severe']).optional(),
  bodyCompositionDataAvailable: z.boolean().optional(),
});

export type MedicationInput = z.infer<typeof medicationSchema>;

// Full intake form schema
export const intakeDataSchema = z.object({
  personalInfo: personalInfoSchema.optional(),
  healthHistory: healthHistorySchema.optional(),
  symptomAssessment: symptomAssessmentSchema.optional(),
  trainingProfile: trainingProfileSchema.optional(),
  nutritionHistory: nutritionHistorySchema.optional(),
  lifestyle: lifestyleSchema.optional(),
  goals: goalsSchema.optional(),
  medication: medicationSchema.optional(),
});

export type IntakeDataInput = z.infer<typeof intakeDataSchema>;

/**
 * Validates a single section of the intake form
 * Used for auto-save functionality
 */
export function validateIntakeSection(section: string, data: unknown): boolean {
  const sectionSchemas: Record<string, z.ZodSchema> = {
    personal_info: personalInfoSchema,
    health_history: healthHistorySchema,
    symptom_assessment: symptomAssessmentSchema,
    training_profile: trainingProfileSchema,
    nutrition_history: nutritionHistorySchema,
    lifestyle: lifestyleSchema,
    goals: goalsSchema,
    medication: medicationSchema,
  };

  const schema = sectionSchemas[section];
  if (!schema) {
    throw new Error(`Unknown intake section: ${section}`);
  }

  const result = schema.safeParse(data);
  return result.success;
}

/**
 * Validates complete intake form for submission
 * Checks that all required sections are present and valid
 */
export function validateIntakeSubmission(data: unknown): { valid: boolean; errors: Record<string, string[]> } {
  const result = intakeDataSchema.safeParse(data);

  if (result.success) {
    return { valid: true, errors: {} };
  }

  const errors: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join('.');
    if (!errors[path]) {
      errors[path] = [];
    }
    errors[path].push(issue.message);
  }

  return { valid: false, errors };
}

/**
 * Gets validation errors for a specific section
 * Throws for unknown section names.
 */
export function getSectionErrors(section: string, data: unknown): string[] {
  const sectionSchemas: Record<string, z.ZodSchema> = {
    personal_info: personalInfoSchema,
    health_history: healthHistorySchema,
    symptom_assessment: symptomAssessmentSchema,
    training_profile: trainingProfileSchema,
    nutrition_history: nutritionHistorySchema,
    lifestyle: lifestyleSchema,
    goals: goalsSchema,
    medication: medicationSchema,
  };

  const schema = sectionSchemas[section];
  if (!schema) {
    throw new Error(`Unknown intake section: ${section}`);
  }

  const result = schema.safeParse(data);
  if (result.success) {
    return [];
  }

  return result.error.issues.map((issue) => issue.message);
}
