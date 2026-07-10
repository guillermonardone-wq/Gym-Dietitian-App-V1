import {
  INTAKE_COMPLETION_COPY,
  INTAKE_SECTIONS,
  firstIncompleteSectionIndex,
} from '../sections';

// Brand-voice guardrail: these must never appear in client-facing intake copy.
const PROHIBITED = [
  'transform',
  'journey',
  'detox',
  'weight loss',
  'compassionate',
  'non-judgmental',
  'nonjudgmental',
];

function collectClientFacingStrings(): string[] {
  const strings: string[] = [];
  for (const section of INTAKE_SECTIONS) {
    strings.push(section.title, section.intro);
    for (const field of section.fields) {
      strings.push(field.label);
      if (field.help) strings.push(field.help);
      if (field.placeholder) strings.push(field.placeholder);
      field.options?.forEach((o) => strings.push(o.label));
    }
  }
  strings.push(
    INTAKE_COMPLETION_COPY.heading,
    INTAKE_COMPLETION_COPY.body,
    INTAKE_COMPLETION_COPY.cta
  );
  return strings;
}

describe('intake brand-voice lint', () => {
  const strings = collectClientFacingStrings();

  it.each(PROHIBITED)('never uses the prohibited word/phrase "%s"', (word) => {
    const offenders = strings.filter((s) => s.toLowerCase().includes(word));
    expect(offenders).toEqual([]);
  });

  it('never shows a calorie count to the client', () => {
    const calorieMentions = strings.filter((s) =>
      /calorie|kcal|\bcals?\b/i.test(s)
    );
    expect(calorieMentions).toEqual([]);
  });

  it('covers all eight intake sections in schema order', () => {
    expect(INTAKE_SECTIONS.map((s) => s.key)).toEqual([
      'personalInfo',
      'healthHistory',
      'symptomAssessment',
      'trainingProfile',
      'nutritionHistory',
      'lifestyle',
      'goals',
      'medication',
    ]);
  });
});

describe('intake save/resume', () => {
  it('starts at section 0 with no saved data', () => {
    expect(firstIncompleteSectionIndex(null)).toBe(0);
    expect(firstIncompleteSectionIndex({})).toBe(0);
  });

  it('resumes at the first section that has no saved values', () => {
    // personalInfo done, healthHistory empty -> resume at index 1
    expect(
      firstIncompleteSectionIndex({ personalInfo: { firstName: 'Sam' } })
    ).toBe(1);
  });

  it('treats an empty section object as incomplete', () => {
    expect(
      firstIncompleteSectionIndex({
        personalInfo: { firstName: 'Sam' },
        healthHistory: {},
      })
    ).toBe(1);
  });

  it('lands on the last section when everything is filled', () => {
    const filled: Record<string, unknown> = {};
    INTAKE_SECTIONS.forEach((s) => {
      filled[s.key] = { touched: true };
    });
    expect(firstIncompleteSectionIndex(filled)).toBe(INTAKE_SECTIONS.length - 1);
  });
});
