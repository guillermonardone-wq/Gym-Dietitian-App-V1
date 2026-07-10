import {
  AppetiteSuppression,
  ClassificationInput,
  GLP1Medication,
  SymptomRating,
  TitrationStage,
  TrainingSplit,
} from '@/lib/modules/classification/types';
import type { IntakeData } from './types';

/**
 * Bridge the 7-section intake into the classification engine's input.
 *
 * The clinical symptom ratings the engine keys on (structured GI/skin/joint
 * "often/always" scores) are NOT captured by the free-form 7-section intake,
 * so they default to NEVER here — clinical detection from the free-form
 * symptom section is deferred to M3 (review console + validation hardening).
 * Training data is mapped where available, and the medication section drives
 * the GLP-1 fields so an on-protocol client routes to RECOMP_ON_PROTOCOL.
 */

const SPLIT_MAP: Record<string, TrainingSplit> = {
  push_pull_legs: TrainingSplit.PUSH_PULL_LEGS,
  upper_lower: TrainingSplit.UPPER_LOWER,
  body_part_split: TrainingSplit.BODY_PART_SPLIT,
  full_body: TrainingSplit.FULL_BODY,
  linear_periodization: TrainingSplit.LINEAR_PERIODIZATION,
};

function parseFrequency(frequency?: string): number {
  if (!frequency) return 3;
  const match = frequency.match(/\d+/);
  const value = match ? parseInt(match[0], 10) : 3;
  return Math.max(0, Math.min(7, value));
}

export function bridgeIntakeToClassificationInput(
  data: IntakeData
): ClassificationInput {
  const training = data.trainingProfile ?? {};
  const medication = data.medication ?? {};

  const glp1Active = medication.onGlp1 === true;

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
    training_frequency: parseFrequency(training.frequency),
    training_split:
      (training.split && SPLIT_MAP[training.split]) || TrainingSplit.OTHER,
    training_years: training.yearsOfExperience ?? 0,
    tracking_comfort: 3,
    // GLP-1 fields (drive RECOMP_ON_PROTOCOL)
    glp1_active: glp1Active || undefined,
    glp1_medication: medication.medicationName as GLP1Medication | undefined,
    glp1_dose: medication.currentDose,
    glp1_titration_stage: medication.titrationStage as TitrationStage | undefined,
    glp1_prescriber_supervised: medication.prescriberSupervised,
    glp1_weeks_on_medication: medication.weeksOnMedication,
    appetite_suppression: medication.appetiteSuppression as
      | AppetiteSuppression
      | undefined,
    body_composition_data_available: medication.bodyCompositionDataAvailable,
  };
}
