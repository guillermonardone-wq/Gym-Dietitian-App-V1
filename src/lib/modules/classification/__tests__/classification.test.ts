import { classifyClient } from '../engine';
import {
  AppetiteSuppression,
  ClassificationInput,
  ClassificationModifier,
  ClassificationType,
  GLP1Medication,
  SymptomRating,
  TitrationStage,
  TrainingSplit,
} from '../types';

/**
 * Symptom-free, non-GLP-1 baseline used by the table-driven GLP-1 tests.
 * Overrides are shallow-merged so each case states only what it changes.
 */
function baseInput(overrides: Partial<ClassificationInput> = {}): ClassificationInput {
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
    training_frequency: 3,
    training_split: TrainingSplit.UPPER_LOWER,
    training_years: 2,
    tracking_comfort: 3,
    ...overrides,
  };
}

describe('Classification Engine', () => {
  /**
   * Test 1: Healthy beginner lifter → STANDARD_BODY_RECOMP
   * No symptoms, 3x/week, PPL split, 1 year training
   */
  it('Test 1: Should classify healthy beginner lifter as STANDARD_BODY_RECOMP', () => {
    const intake: ClassificationInput = {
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
      training_frequency: 3,
      training_split: TrainingSplit.PUSH_PULL_LEGS,
      training_years: 1,
      tracking_comfort: 3,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(ClassificationType.STANDARD_BODY_RECOMP);
    expect(result.reasoning).toContain('No clinical triggers');
  });

  /**
   * Test 2: Healthy experienced lifter → ADVANCED_CARB_CYCLING
   * No symptoms, 6x/week, body-part split, 4 years, tracks macros comfort=5
   */
  it('Test 2: Should classify healthy experienced lifter as ADVANCED_CARB_CYCLING', () => {
    const intake: ClassificationInput = {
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
      training_frequency: 6,
      training_split: TrainingSplit.BODY_PART_SPLIT,
      training_years: 4,
      tracking_comfort: 5,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(ClassificationType.ADVANCED_CARB_CYCLING);
    expect(result.reasoning).toContain('Advanced lifter profile');
    expect(result.reasoning).toContain('6x/week');
    expect(result.reasoning).toContain('body-part split');
  });

  /**
   * Test 3: GI symptoms present → CLINICAL_ANTI_INFLAMMATORY
   * Bloating 'Often', 3x/week training, no other flags
   */
  it('Test 3: Should classify client with GI symptoms as CLINICAL_ANTI_INFLAMMATORY', () => {
    const intake: ClassificationInput = {
      gi_symptoms: {
        bloating: SymptomRating.OFTEN,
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
      training_frequency: 3,
      training_split: TrainingSplit.PUSH_PULL_LEGS,
      training_years: 2,
      tracking_comfort: 3,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(
      ClassificationType.CLINICAL_ANTI_INFLAMMATORY
    );
    expect(result.reasoning).toContain('GI symptom(s)');
  });

  /**
   * Test 4: Skin symptoms only → CLINICAL_ANTI_INFLAMMATORY
   * Eczema 'Often', all other symptoms 'Never', 5x/week lifter
   */
  it('Test 4: Should classify client with skin symptoms as CLINICAL_ANTI_INFLAMMATORY', () => {
    const intake: ClassificationInput = {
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
        eczema: SymptomRating.OFTEN,
        rosacea: SymptomRating.NEVER,
        rashes: SymptomRating.NEVER,
        dry_skin: SymptomRating.NEVER,
      },
      joint_muscle_symptoms: {
        unexplained_joint_pain: SymptomRating.NEVER,
        chronic_headaches: SymptomRating.NEVER,
      },
      has_autoimmune: false,
      training_frequency: 5,
      training_split: TrainingSplit.BODY_PART_SPLIT,
      training_years: 3,
      tracking_comfort: 4,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(
      ClassificationType.CLINICAL_ANTI_INFLAMMATORY
    );
    expect(result.reasoning).toContain('skin symptom(s)');
  });

  /**
   * Test 5: Joint pain trigger → CLINICAL_ANTI_INFLAMMATORY
   * Unexplained joint pain 'Always', advanced lifter profile
   */
  it('Test 5: Should classify client with joint pain as CLINICAL_ANTI_INFLAMMATORY', () => {
    const intake: ClassificationInput = {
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
        unexplained_joint_pain: SymptomRating.ALWAYS,
        chronic_headaches: SymptomRating.NEVER,
      },
      has_autoimmune: false,
      training_frequency: 6,
      training_split: TrainingSplit.BODY_PART_SPLIT,
      training_years: 5,
      tracking_comfort: 5,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(
      ClassificationType.CLINICAL_ANTI_INFLAMMATORY
    );
    expect(result.reasoning).toContain('joint/muscle symptom(s)');
  });

  /**
   * Test 6: Autoimmune condition → CLINICAL_ANTI_INFLAMMATORY
   * All symptoms 'Never' but reports Hashimoto's
   */
  it('Test 6: Should classify client with autoimmune condition as CLINICAL_ANTI_INFLAMMATORY', () => {
    const intake: ClassificationInput = {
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
      has_autoimmune: true,
      autoimmune_condition: "Hashimoto's",
      training_frequency: 4,
      training_split: TrainingSplit.UPPER_LOWER,
      training_years: 3,
      tracking_comfort: 3,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(
      ClassificationType.CLINICAL_ANTI_INFLAMMATORY
    );
    expect(result.reasoning).toContain('autoimmune condition');
    expect(result.reasoning).toContain("Hashimoto's");
  });

  /**
   * Test 7: Almost-advanced lifter → STANDARD_BODY_RECOMP
   * 5x/week, upper/lower split (NOT body-part), 3 years
   */
  it('Test 7: Should classify almost-advanced lifter as STANDARD_BODY_RECOMP', () => {
    const intake: ClassificationInput = {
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
      training_frequency: 5,
      training_split: TrainingSplit.UPPER_LOWER,
      training_years: 3,
      tracking_comfort: 4,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(ClassificationType.STANDARD_BODY_RECOMP);
    expect(result.reasoning).not.toContain('Advanced lifter');
  });

  /**
   * Test 8: Experienced but uncomfortable → STANDARD_BODY_RECOMP
   * 6x/week, body-part split, 5 years, tracking_comfort=2
   */
  it('Test 8: Should classify experienced uncomfortable lifter as STANDARD_BODY_RECOMP', () => {
    const intake: ClassificationInput = {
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
      training_frequency: 6,
      training_split: TrainingSplit.BODY_PART_SPLIT,
      training_years: 5,
      tracking_comfort: 2,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(ClassificationType.STANDARD_BODY_RECOMP);
    expect(result.reasoning).not.toContain('Advanced lifter');
  });

  /**
   * Test 9: Borderline GI → STANDARD_BODY_RECOMP
   * Bloating 'Sometimes', gas 'Sometimes', no 'Often' or 'Always' ratings
   */
  it('Test 9: Should classify borderline GI symptoms as STANDARD_BODY_RECOMP', () => {
    const intake: ClassificationInput = {
      gi_symptoms: {
        bloating: SymptomRating.SOMETIMES,
        gas: SymptomRating.SOMETIMES,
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
      training_frequency: 4,
      training_split: TrainingSplit.FULL_BODY,
      training_years: 2,
      tracking_comfort: 3,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(ClassificationType.STANDARD_BODY_RECOMP);
    expect(result.reasoning).toContain('No clinical triggers');
  });

  /**
   * Test 10: Multiple mild + one severe → CLINICAL_ANTI_INFLAMMATORY
   * Bloating 'Sometimes', gas 'Sometimes', acne 'Often'
   */
  it('Test 10: Should classify multiple mild + one severe symptom as CLINICAL_ANTI_INFLAMMATORY', () => {
    const intake: ClassificationInput = {
      gi_symptoms: {
        bloating: SymptomRating.SOMETIMES,
        gas: SymptomRating.SOMETIMES,
        diarrhea: SymptomRating.NEVER,
        constipation: SymptomRating.NEVER,
        acid_reflux: SymptomRating.NEVER,
        nausea: SymptomRating.NEVER,
        cramping: SymptomRating.NEVER,
      },
      skin_symptoms: {
        acne: SymptomRating.OFTEN,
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
      training_frequency: 4,
      training_split: TrainingSplit.FULL_BODY,
      training_years: 2,
      tracking_comfort: 3,
    };

    const result = classifyClient(intake);

    expect(result.classification).toBe(
      ClassificationType.CLINICAL_ANTI_INFLAMMATORY
    );
    expect(result.reasoning).toContain('skin symptom(s)');
  });
});

describe('Classification Engine - RECOMP_ON_PROTOCOL (GLP-1)', () => {
  type Case = {
    name: string;
    input: ClassificationInput;
    expected: ClassificationType;
    modifier?: ClassificationModifier;
  };

  const cases: Case[] = [
    {
      name: 'active GLP-1, no clinical flags -> RECOMP_ON_PROTOCOL',
      input: baseInput({
        glp1_active: true,
        glp1_medication: GLP1Medication.SEMAGLUTIDE,
        glp1_dose: '0.5mg',
        glp1_titration_stage: TitrationStage.STABLE,
        glp1_prescriber_supervised: true,
        glp1_weeks_on_medication: 12,
        appetite_suppression: AppetiteSuppression.MODERATE,
      }),
      expected: ClassificationType.RECOMP_ON_PROTOCOL,
      modifier: ClassificationModifier.GLP1_ON_PROTOCOL,
    },
    {
      name: 'active GLP-1 on an advanced-lifter profile -> RECOMP_ON_PROTOCOL (precedence over carb cycling)',
      input: baseInput({
        training_frequency: 6,
        training_split: TrainingSplit.BODY_PART_SPLIT,
        training_years: 5,
        tracking_comfort: 5,
        glp1_active: true,
        glp1_medication: GLP1Medication.TIRZEPATIDE,
        glp1_dose: '5mg',
        glp1_prescriber_supervised: true,
        appetite_suppression: AppetiteSuppression.MILD,
      }),
      expected: ClassificationType.RECOMP_ON_PROTOCOL,
      modifier: ClassificationModifier.GLP1_ON_PROTOCOL,
    },
    {
      name: 'active GLP-1 WITH clinical flags -> CLINICAL wins, GLP-1 recorded as modifier',
      input: baseInput({
        gi_symptoms: {
          bloating: SymptomRating.OFTEN,
          gas: SymptomRating.NEVER,
          diarrhea: SymptomRating.NEVER,
          constipation: SymptomRating.NEVER,
          acid_reflux: SymptomRating.NEVER,
          nausea: SymptomRating.NEVER,
          cramping: SymptomRating.NEVER,
        },
        glp1_active: true,
        glp1_medication: GLP1Medication.SEMAGLUTIDE,
        glp1_dose: '1mg',
        glp1_prescriber_supervised: true,
        appetite_suppression: AppetiteSuppression.SEVERE,
      }),
      expected: ClassificationType.CLINICAL_ANTI_INFLAMMATORY,
      modifier: ClassificationModifier.GLP1_ON_PROTOCOL,
    },
    {
      name: 'glp1_active explicitly false -> unchanged (standard)',
      input: baseInput({ glp1_active: false }),
      expected: ClassificationType.STANDARD_BODY_RECOMP,
    },
    {
      name: 'no GLP-1 fields at all -> unchanged (standard)',
      input: baseInput(),
      expected: ClassificationType.STANDARD_BODY_RECOMP,
    },
  ];

  it.each(cases)('$name', ({ input, expected, modifier }) => {
    const result = classifyClient(input);
    expect(result.classification).toBe(expected);
    if (modifier) {
      expect(result.modifiers).toContain(modifier);
    } else {
      expect(result.modifiers).toEqual([]);
    }
  });

  it('raises review flags when GLP-1 is active but medication/dose are missing', () => {
    const result = classifyClient(baseInput({ glp1_active: true }));
    expect(result.classification).toBe(ClassificationType.RECOMP_ON_PROTOCOL);
    expect(result.reviewFlags).toEqual(
      expect.arrayContaining([
        expect.stringContaining('no medication named'),
        expect.stringContaining('no current dose'),
        expect.stringContaining('appetite suppression severity not reported'),
      ])
    );
  });

  it('flags unsupervised GLP-1 use for Sandra review', () => {
    const result = classifyClient(
      baseInput({
        glp1_active: true,
        glp1_medication: GLP1Medication.LIRAGLUTIDE,
        glp1_dose: '1.2mg',
        glp1_prescriber_supervised: false,
        appetite_suppression: AppetiteSuppression.MODERATE,
      })
    );
    expect(result.reviewFlags).toEqual(
      expect.arrayContaining([
        expect.stringContaining('NOT prescriber-supervised'),
      ])
    );
  });

  it('produces no review flags for a client who is not on a GLP-1', () => {
    expect(classifyClient(baseInput()).reviewFlags).toEqual([]);
  });

  it('is deterministic across repeated calls', () => {
    const input = baseInput({
      glp1_active: true,
      glp1_medication: GLP1Medication.TIRZEPATIDE,
      glp1_dose: '2.5mg',
      appetite_suppression: AppetiteSuppression.MODERATE,
    });
    expect(classifyClient(input)).toEqual(classifyClient(input));
  });
});
