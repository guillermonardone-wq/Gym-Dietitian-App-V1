import type { ClassificationType } from '@prisma/client';

export enum IntakeSection {
  PERSONAL_INFO = 'personal_info',
  HEALTH_HISTORY = 'health_history',
  SYMPTOM_ASSESSMENT = 'symptom_assessment',
  TRAINING_PROFILE = 'training_profile',
  NUTRITION_HISTORY = 'nutrition_history',
  LIFESTYLE = 'lifestyle',
  GOALS = 'goals',
  MEDICATION = 'medication',
}

export interface PersonalInfo {
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  sex?: 'male' | 'female' | 'other';
  height?: string;
  weight?: number;
  heightUnit?: 'ft' | 'cm';
  weightUnit?: 'lbs' | 'kg';
}

export interface HealthHistory {
  conditions?: string[];
  medications?: string[];
  allergies?: string[];
  surgeries?: string[];
  familyHistory?: string;
}

export interface Symptom {
  name: string;
  severity: number; // 0-10 scale
  frequency: string;
}

export interface SymptomAssessment {
  symptoms?: Symptom[];
  notes?: string;
}

export interface TrainingProfile {
  frequency?: string; // days per week
  type?: string[]; // e.g., ['strength', 'cardio', 'mobility']
  split?: string; // e.g., 'upper_lower', 'push_pull_legs', 'full_body'
  yearsOfExperience?: number;
  currentGoal?: string;
  injuryHistory?: string;
}

export interface NutritionHistory {
  mealsPerDay?: number;
  waterIntakeOz?: number;
  supplements?: string[];
  dietaryRestrictions?: string[];
  cuisinePreferences?: string[];
}

export interface Lifestyle {
  occupation?: string;
  hoursPerWeekWork?: number;
  sleepHoursPerNight?: number;
  stressLevel?: 'low' | 'moderate' | 'high';
  alcoholConsumption?: string;
  smokerStatus?: 'yes' | 'no' | 'former';
}

export interface Goals {
  primaryGoal?: string;
  secondaryGoal?: string;
  timeframe?: string;
  barriers?: string[];
  readinessLevel?: 'low' | 'moderate' | 'high';
  expectations?: string;
}

export interface Medication {
  onGlp1?: boolean;
  medicationName?: 'semaglutide' | 'tirzepatide' | 'liraglutide' | 'other';
  currentDose?: string;
  titrationStage?: 'early_titration' | 'stable' | 'recently_increased';
  prescriberSupervised?: boolean;
  weeksOnMedication?: number;
  appetiteSuppression?: 'mild' | 'moderate' | 'severe';
  bodyCompositionDataAvailable?: boolean;
}

export interface IntakeData {
  personalInfo?: PersonalInfo;
  healthHistory?: HealthHistory;
  symptomAssessment?: SymptomAssessment;
  trainingProfile?: TrainingProfile;
  nutritionHistory?: NutritionHistory;
  lifestyle?: Lifestyle;
  goals?: Goals;
  medication?: Medication;
}

export interface IntakeRecord {
  id: string;
  userId: string;
  version: number;
  data: IntakeData;
  classification?: ClassificationType;
  macros?: Record<string, unknown>;
  submittedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface SubmitIntakeResult {
  intakeId: string;
  classification: ClassificationType;
  macros: Record<string, unknown>;
}
