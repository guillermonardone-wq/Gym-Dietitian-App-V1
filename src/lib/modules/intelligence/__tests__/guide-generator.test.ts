import {
  deriveGuideMacros,
  extractGuideGenerationContext,
} from '../guide-generator';
import { ClassificationType } from '@/lib/modules/classification/types';

const baseQuiz = {
  type: 'nutrition-type-quiz',
  nutritionTypeQuiz: {
    formData: {
      gi_symptoms: {
        bloating: 'never',
        gas: 'never',
        diarrhea: 'never',
        constipation: 'never',
        acid_reflux: 'never',
        nausea: 'never',
        cramping: 'never',
      },
      skin_symptoms: {
        acne: 'never',
        eczema: 'never',
        rosacea: 'never',
        rashes: 'never',
        dry_skin: 'never',
      },
      joint_muscle_symptoms: {
        unexplained_joint_pain: 'never',
        chronic_headaches: 'never',
      },
      has_autoimmune: false,
      training_frequency: 3,
      training_split: 'upper_lower',
      training_years: 2,
      tracking_comfort: 3,
    },
    result: null,
  },
};

describe('extractGuideGenerationContext - medication section', () => {
  it('routes an active-GLP-1 intake to RECOMP_ON_PROTOCOL and its manifest', () => {
    const ctx = extractGuideGenerationContext({
      ...baseQuiz,
      medication: {
        onGlp1: true,
        medicationName: 'tirzepatide',
        currentDose: '5mg',
        appetiteSuppression: 'moderate',
        prescriberSupervised: true,
      },
    });
    expect(ctx.classification).toBe(ClassificationType.RECOMP_ON_PROTOCOL);
    expect(ctx.formData.glp1_active).toBe(true);
    expect(ctx.manifest.classification).toBe('RECOMP_ON_PROTOCOL');
    expect(ctx.manifest.sections.some((s) => s.id === 'protein_architecture')).toBe(
      true
    );
  });

  it('leaves classification unchanged when no medication section is present', () => {
    const ctx = extractGuideGenerationContext(baseQuiz);
    expect(ctx.classification).toBe(ClassificationType.STANDARD_BODY_RECOMP);
    expect(ctx.formData.glp1_active).toBeUndefined();
  });

  it('ignores a medication section that reports no GLP-1 use', () => {
    const ctx = extractGuideGenerationContext({
      ...baseQuiz,
      medication: { onGlp1: false },
    });
    expect(ctx.classification).toBe(ClassificationType.STANDARD_BODY_RECOMP);
  });

  it('respects an explicit fallback classification override', () => {
    const ctx = extractGuideGenerationContext(
      { ...baseQuiz, medication: { onGlp1: true } },
      ClassificationType.CLINICAL_ANTI_INFLAMMATORY
    );
    expect(ctx.classification).toBe(ClassificationType.CLINICAL_ANTI_INFLAMMATORY);
  });
});

describe('deriveGuideMacros - RECOMP_ON_PROTOCOL', () => {
  const formData = extractGuideGenerationContext({
    ...baseQuiz,
    medication: { onGlp1: true, appetiteSuppression: 'moderate' },
  }).formData;

  it('produces protein-forward, conservative starter macros', () => {
    const macros = deriveGuideMacros(
      ClassificationType.RECOMP_ON_PROTOCOL,
      formData
    );
    const standard = deriveGuideMacros(
      ClassificationType.STANDARD_BODY_RECOMP,
      formData
    );
    // Higher protein and a lower (protective) starter calorie floor than standard.
    expect(macros.proteinG).toBeGreaterThan(standard.proteinG);
    expect(macros.dailyCalories).toBeLessThan(standard.dailyCalories);
    expect(macros.carbsG).toBeGreaterThanOrEqual(120);
  });
});
