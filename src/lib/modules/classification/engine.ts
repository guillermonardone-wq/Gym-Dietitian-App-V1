import {
  ClassificationInput,
  ClassificationModifier,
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
 * Collect non-fatal data-quality flags for a GLP-1 client so Sandra can
 * review incomplete or clinically-notable intakes.
 */
function collectGlp1ReviewFlags(intake: ClassificationInput): string[] {
  const flags: string[] = [];
  if (!intake.glp1_active) {
    return flags;
  }
  if (!intake.glp1_medication) {
    flags.push('GLP-1 reported active but no medication named');
  }
  if (!intake.glp1_dose) {
    flags.push('GLP-1 reported active but no current dose provided');
  }
  if (intake.glp1_prescriber_supervised === false) {
    flags.push('GLP-1 use reported as NOT prescriber-supervised');
  }
  if (intake.appetite_suppression === undefined) {
    flags.push('GLP-1 active but appetite suppression severity not reported');
  }
  return flags;
}

/**
 * Deterministic classification engine
 *
 * Algorithm (exact - no AI), precedence order:
 * Step 1: Clinical/Anti-Inflammatory triggers (highest precedence). Active
 *         GLP-1 use here does NOT override clinical; it is recorded as a
 *         GLP1_ON_PROTOCOL modifier instead.
 * Step 2: Active GLP-1 use -> RECOMP_ON_PROTOCOL (takes precedence over both
 *         the advanced-lifter and standard tracks; a medicated, appetite-
 *         suppressed client should not be routed to aggressive carb cycling).
 * Step 3: Advanced Lifter criteria -> ADVANCED_CARB_CYCLING.
 * Step 4: Default -> STANDARD_BODY_RECOMP.
 *
 * @param intake - Client intake data
 * @returns Classification result with reasoning, modifiers, and review flags
 */
export function classifyClient(
  intake: ClassificationInput
): ClassificationResult {
  // Validate input
  const validatedIntake = ClassificationInputSchema.parse(intake);

  const glp1Active = validatedIntake.glp1_active === true;
  const reviewFlags = collectGlp1ReviewFlags(validatedIntake);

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

    // Clinical wins the track even when the client is on a GLP-1; record the
    // on-protocol context as a modifier rather than switching tracks.
    const modifiers = glp1Active ? [ClassificationModifier.GLP1_ON_PROTOCOL] : [];
    const glp1Note = glp1Active
      ? ' Client is also on a GLP-1 protocol (recorded as a modifier); clinical anti-inflammatory needs take precedence.'
      : '';
    return {
      classification: ClassificationType.CLINICAL_ANTI_INFLAMMATORY,
      reasoning: `Clinical triggers detected: ${triggerReasons.join('; ')}. Client requires anti-inflammatory nutrition protocol.${glp1Note}`,
      modifiers,
      reviewFlags,
    };
  }

  // Step 2: Active GLP-1 use -> RECOMP_ON_PROTOCOL (precedence over advanced
  // and standard tracks).
  if (glp1Active) {
    const medication = validatedIntake.glp1_medication
      ? validatedIntake.glp1_medication
      : 'unspecified GLP-1';
    const suppression = validatedIntake.appetite_suppression
      ? `${validatedIntake.appetite_suppression} appetite suppression`
      : 'appetite suppression not reported';
    return {
      classification: ClassificationType.RECOMP_ON_PROTOCOL,
      reasoning: `Active GLP-1 use (${medication}, ${suppression}). Routed to on-protocol recomposition: lean-mass preservation and protein-first architecture take priority over the medication-driven deficit.`,
      modifiers: [ClassificationModifier.GLP1_ON_PROTOCOL],
      reviewFlags,
    };
  }

  // Step 3: Check for Advanced Lifter
  const isAdvancedLifter =
    validatedIntake.training_frequency >= 5 &&
    validatedIntake.training_split === TrainingSplit.BODY_PART_SPLIT &&
    validatedIntake.training_years >= 2 &&
    validatedIntake.tracking_comfort >= 4;

  if (isAdvancedLifter) {
    return {
      classification: ClassificationType.ADVANCED_CARB_CYCLING,
      reasoning: `Advanced lifter profile: ${validatedIntake.training_frequency}x/week training, body-part split, ${validatedIntake.training_years} years experience, tracking comfort ${validatedIntake.tracking_comfort}/5. Ready for carb cycling protocol.`,
      modifiers: [],
      reviewFlags,
    };
  }

  // Step 4: Default
  return {
    classification: ClassificationType.STANDARD_BODY_RECOMP,
    reasoning:
      'No clinical triggers detected and does not meet advanced lifter criteria. Standard body recomposition protocol recommended.',
    modifiers: [],
    reviewFlags,
  };
}
