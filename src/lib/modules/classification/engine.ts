import {
  ClassificationInput,
  ClassificationResult,
  ClassificationType,
  ClassificationInputSchema,
  SymptomRating,
  TrainingSplit,
} from './types';

/**
 * Count symptoms rated 'Often' or 'Always' in a given category
 */
function countHighSeveritySymptoms(
  symptoms: Record<string, SymptomRating>
): number {
  return Object.values(symptoms).filter(
    (rating) => rating === SymptomRating.OFTEN || rating === SymptomRating.ALWAYS
  ).length;
}

/**
 * Deterministic classification engine
 *
 * Algorithm (exact - no AI):
 * Step 1: Check for Clinical/Anti-Inflammatory triggers
 * Step 2: Check for Advanced Lifter criteria
 * Step 3: Default to STANDARD_BODY_RECOMP
 *
 * @param intake - Client intake data
 * @returns Classification result with reasoning
 */
export function classifyClient(
  intake: ClassificationInput
): ClassificationResult {
  // Validate input
  const validatedIntake = ClassificationInputSchema.parse(intake);

  // Step 1: Check for Clinical/Anti-Inflammatory triggers
  const giFlags = countHighSeveritySymptoms(validatedIntake.gi_symptoms);
  const skinFlags = countHighSeveritySymptoms(validatedIntake.skin_symptoms);
  const jointFlags = countHighSeveritySymptoms(
    validatedIntake.joint_muscle_symptoms
  );
  const hasAutoimmune = validatedIntake.has_autoimmune;

  if (giFlags >= 1 || skinFlags >= 1 || jointFlags >= 1 || hasAutoimmune) {
    let triggerReasons: string[] = [];

    if (giFlags >= 1) {
      triggerReasons.push(`${giFlags} GI symptom(s) rated 'Often' or 'Always'`);
    }
    if (skinFlags >= 1) {
      triggerReasons.push(
        `${skinFlags} skin symptom(s) rated 'Often' or 'Always'`
      );
    }
    if (jointFlags >= 1) {
      triggerReasons.push(
        `${jointFlags} joint/muscle symptom(s) rated 'Often' or 'Always'`
      );
    }
    if (hasAutoimmune) {
      triggerReasons.push(
        `autoimmune condition reported${
          validatedIntake.autoimmune_condition
            ? ` (${validatedIntake.autoimmune_condition})`
            : ''
        }`
      );
    }

    return {
      classification: ClassificationType.CLINICAL_ANTI_INFLAMMATORY,
      reasoning: `Clinical triggers detected: ${triggerReasons.join('; ')}. Client requires anti-inflammatory nutrition protocol.`,
    };
  }

  // Step 2: Check for Advanced Lifter
  const isAdvancedLifter =
    validatedIntake.training_frequency >= 5 &&
    validatedIntake.training_split === TrainingSplit.BODY_PART_SPLIT &&
    validatedIntake.training_years >= 2 &&
    validatedIntake.tracking_comfort >= 4;

  if (isAdvancedLifter) {
    return {
      classification: ClassificationType.ADVANCED_CARB_CYCLING,
      reasoning: `Advanced lifter profile: ${validatedIntake.training_frequency}x/week training, body-part split, ${validatedIntake.training_years} years experience, tracking comfort ${validatedIntake.tracking_comfort}/5. Ready for carb cycling protocol.`,
    };
  }

  // Step 3: Default
  return {
    classification: ClassificationType.STANDARD_BODY_RECOMP,
    reasoning:
      'No clinical triggers detected and does not meet advanced lifter criteria. Standard body recomposition protocol recommended.',
  };
}
