/**
 * Declarative config for the client-facing intake form, built from the intake
 * validation schema (src/lib/modules/intake/validation.ts) as the source of
 * truth for section + field names.
 *
 * IMPORTANT (brand voice): every client-facing string in this file is scanned
 * by src/app/(app)/(client)/intake/__tests__/prohibited-words.test.ts. Keep the
 * voice direct, credential-led, and additive. Never use: transform, journey,
 * detox, weight loss, compassionate, non-judgmental. Never show calorie counts.
 */

export type FieldType =
  | 'text'
  | 'number'
  | 'textarea'
  | 'select'
  | 'boolean'
  | 'list';

export interface FieldOption {
  value: string;
  label: string;
}

export interface IntakeField {
  key: string;
  label: string;
  type: FieldType;
  options?: FieldOption[];
  placeholder?: string;
  help?: string;
}

export interface IntakeSectionConfig {
  key: string;
  title: string;
  intro: string;
  fields: IntakeField[];
}

export const INTAKE_SECTIONS: IntakeSectionConfig[] = [
  {
    key: 'personalInfo',
    title: 'About you',
    intro: 'The basics Sandra needs to build around you. This is the starting point, not the whole picture.',
    fields: [
      { key: 'firstName', label: 'First name', type: 'text' },
      { key: 'lastName', label: 'Last name', type: 'text' },
      { key: 'dateOfBirth', label: 'Date of birth', type: 'text', placeholder: 'YYYY-MM-DD' },
      {
        key: 'sex',
        label: 'Sex',
        type: 'select',
        options: [
          { value: 'male', label: 'Male' },
          { value: 'female', label: 'Female' },
          { value: 'other', label: 'Other' },
        ],
      },
      { key: 'height', label: 'Height', type: 'text', placeholder: `e.g. 5'10"` },
      { key: 'weight', label: 'Bodyweight (lbs)', type: 'number' },
    ],
  },
  {
    key: 'healthHistory',
    title: 'Health history',
    intro: 'Anything on your medical record that should shape your plan. The more Sandra knows, the more precise your guide.',
    fields: [
      { key: 'conditions', label: 'Medical conditions', type: 'list', help: 'Separate with commas' },
      { key: 'medications', label: 'Current medications', type: 'list', help: 'Separate with commas' },
      { key: 'allergies', label: 'Allergies', type: 'list', help: 'Separate with commas' },
      { key: 'surgeries', label: 'Past surgeries', type: 'list', help: 'Separate with commas' },
      { key: 'familyHistory', label: 'Relevant family history', type: 'textarea' },
    ],
  },
  {
    key: 'symptomAssessment',
    title: 'How you feel day to day',
    intro: 'Tell Sandra about anything you notice — energy, digestion, skin, joints. Add whatever stands out.',
    fields: [
      { key: 'notes', label: 'What do you notice most?', type: 'textarea', placeholder: 'Add anything relevant' },
    ],
  },
  {
    key: 'trainingProfile',
    title: 'How you train',
    intro: 'Your training drives your plan. Give Sandra the real picture of what your week looks like.',
    fields: [
      { key: 'frequency', label: 'Training days per week', type: 'text', placeholder: 'e.g. 4 days per week' },
      { key: 'type', label: 'Training types', type: 'list', help: 'e.g. strength, conditioning' },
      {
        key: 'split',
        label: 'Training split',
        type: 'select',
        options: [
          { value: 'full_body', label: 'Full body' },
          { value: 'upper_lower', label: 'Upper / lower' },
          { value: 'push_pull_legs', label: 'Push / pull / legs' },
          { value: 'body_part_split', label: 'Body-part split' },
          { value: 'linear_periodization', label: 'Linear periodization' },
          { value: 'other', label: 'Other' },
        ],
      },
      { key: 'yearsOfExperience', label: 'Years training', type: 'number' },
      { key: 'currentGoal', label: 'What you want from training', type: 'text' },
      { key: 'injuryHistory', label: 'Injury history', type: 'textarea' },
    ],
  },
  {
    key: 'nutritionHistory',
    title: 'How you eat now',
    intro: 'Your current habits are the foundation Sandra builds on. Be honest — this is what makes the plan yours.',
    fields: [
      { key: 'mealsPerDay', label: 'Meals per day', type: 'number' },
      { key: 'supplements', label: 'Supplements', type: 'list', help: 'Separate with commas' },
      { key: 'dietaryRestrictions', label: 'Foods you avoid', type: 'list', help: 'Separate with commas' },
      { key: 'cuisinePreferences', label: 'Cuisines you love', type: 'list', help: 'Separate with commas' },
    ],
  },
  {
    key: 'lifestyle',
    title: 'Your daily life',
    intro: 'Work, sleep, and stress all shape what a realistic plan looks like for you.',
    fields: [
      { key: 'occupation', label: 'Occupation', type: 'text' },
      { key: 'sleepHoursPerNight', label: 'Sleep per night (hours)', type: 'number' },
      {
        key: 'stressLevel',
        label: 'Typical stress level',
        type: 'select',
        options: [
          { value: 'low', label: 'Low' },
          { value: 'moderate', label: 'Moderate' },
          { value: 'high', label: 'High' },
        ],
      },
    ],
  },
  {
    key: 'goals',
    title: 'What you want to build',
    intro: 'Tell Sandra where you want to get to. Your plan is built to add, strengthen, and support.',
    fields: [
      { key: 'primaryGoal', label: 'Your main goal', type: 'text' },
      { key: 'secondaryGoal', label: 'A secondary goal', type: 'text' },
      { key: 'timeframe', label: 'Timeframe', type: 'text', placeholder: 'e.g. 6 months' },
      {
        key: 'readinessLevel',
        label: 'How ready do you feel to start?',
        type: 'select',
        options: [
          { value: 'low', label: 'Getting there' },
          { value: 'moderate', label: 'Pretty ready' },
          { value: 'high', label: 'All in' },
        ],
      },
      { key: 'expectations', label: 'Anything else Sandra should know?', type: 'textarea' },
    ],
  },
  {
    key: 'medication',
    title: 'Medication',
    intro: 'If you are working alongside a GLP-1 medication under a prescriber, tell Sandra here. It changes how your plan is built — protein-first, so you keep the muscle you train for.',
    fields: [
      {
        key: 'onGlp1',
        label: 'Are you currently on a GLP-1 medication?',
        type: 'boolean',
        help: 'e.g. semaglutide, tirzepatide, liraglutide',
      },
      {
        key: 'medicationName',
        label: 'Which medication?',
        type: 'select',
        options: [
          { value: 'semaglutide', label: 'Semaglutide' },
          { value: 'tirzepatide', label: 'Tirzepatide' },
          { value: 'liraglutide', label: 'Liraglutide' },
          { value: 'other', label: 'Other' },
        ],
      },
      { key: 'currentDose', label: 'Current dose', type: 'text', placeholder: 'e.g. 5mg' },
      {
        key: 'titrationStage',
        label: 'Where are you in your dosing?',
        type: 'select',
        options: [
          { value: 'early_titration', label: 'Early titration' },
          { value: 'stable', label: 'Stable dose' },
          { value: 'recently_increased', label: 'Recently increased' },
        ],
      },
      { key: 'prescriberSupervised', label: 'Prescriber-supervised?', type: 'boolean' },
      { key: 'weeksOnMedication', label: 'Weeks on the medication', type: 'number' },
      {
        key: 'appetiteSuppression',
        label: 'How strong is the appetite change?',
        type: 'select',
        options: [
          { value: 'mild', label: 'Mild' },
          { value: 'moderate', label: 'Moderate' },
          { value: 'severe', label: 'Strong' },
        ],
      },
      {
        key: 'bodyCompositionDataAvailable',
        label: 'Do you have DEXA or InBody data?',
        type: 'boolean',
      },
    ],
  },
];

export const INTAKE_COMPLETION_COPY = {
  heading: 'That’s everything Sandra needs',
  body: 'Sandra is building your guide now. She’ll reach out directly when it’s ready — you don’t need to do anything else. Thank you for the detail; it’s what makes your plan genuinely yours.',
  cta: 'Back to my dashboard',
};

/**
 * Resume point: the index of the first section with no saved values. Returns 0
 * when nothing is saved and the last section when the whole form is filled.
 * Kept pure so it can be unit-tested (intake save/resume).
 */
export function firstIncompleteSectionIndex(
  data: Record<string, unknown> | null | undefined
): number {
  if (!data) return 0;
  const index = INTAKE_SECTIONS.findIndex((s) => {
    const value = data[s.key];
    return !value || Object.keys(value as object).length === 0;
  });
  return index === -1 ? INTAKE_SECTIONS.length - 1 : index;
}
