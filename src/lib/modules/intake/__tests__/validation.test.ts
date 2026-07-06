import {
  personalInfoSchema,
  healthHistorySchema,
  symptomAssessmentSchema,
  trainingProfileSchema,
  nutritionHistorySchema,
  lifestyleSchema,
  goalsSchema,
  intakeDataSchema,
  validateIntakeSection,
  validateIntakeSubmission,
  getSectionErrors,
} from '../validation';

describe('Intake Validation', () => {
  describe('personalInfoSchema', () => {
    it('validates valid personal info', () => {
      const data = {
        firstName: 'John',
        lastName: 'Doe',
        dateOfBirth: '1990-01-01T00:00:00Z',
        sex: 'male',
        height: '6ft',
        weight: 180,
        heightUnit: 'ft',
        weightUnit: 'lbs',
      };

      const result = personalInfoSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('accepts partial personal info', () => {
      const data = {
        firstName: 'John',
        weight: 180,
      };

      const result = personalInfoSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('rejects invalid sex value', () => {
      const data = {
        sex: 'invalid',
      };

      const result = personalInfoSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects negative weight', () => {
      const data = {
        weight: -180,
      };

      const result = personalInfoSchema.safeParse(data);
      expect(result.success).toBe(false);
    });
  });

  describe('healthHistorySchema', () => {
    it('validates health history with arrays', () => {
      const data = {
        conditions: ['diabetes', 'hypertension'],
        medications: ['metformin'],
        allergies: ['peanuts'],
        surgeries: ['appendectomy'],
        familyHistory: 'Heart disease',
      };

      const result = healthHistorySchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('allows empty arrays', () => {
      const data = {
        conditions: [],
        medications: [],
      };

      const result = healthHistorySchema.safeParse(data);
      expect(result.success).toBe(true);
    });
  });

  describe('symptomAssessmentSchema', () => {
    it('validates symptoms with severity rating', () => {
      const data = {
        symptoms: [
          { name: 'Headache', severity: 5, frequency: 'weekly' },
          { name: 'Fatigue', severity: 7, frequency: 'daily' },
        ],
        notes: 'Started last month',
      };

      const result = symptomAssessmentSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('rejects severity outside 0-10 range', () => {
      const data = {
        symptoms: [{ name: 'Headache', severity: 15, frequency: 'weekly' }],
      };

      const result = symptomAssessmentSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('requires symptom name', () => {
      const data = {
        symptoms: [{ severity: 5, frequency: 'weekly' }],
      };

      const result = symptomAssessmentSchema.safeParse(data);
      expect(result.success).toBe(false);
    });
  });

  describe('trainingProfileSchema', () => {
    it('validates training profile', () => {
      const data = {
        frequency: '5 days per week',
        type: ['strength', 'cardio'],
        split: 'upper_lower',
        yearsOfExperience: 3,
        currentGoal: 'Muscle gain',
        injuryHistory: 'Shoulder impingement 2020',
      };

      const result = trainingProfileSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('rejects negative years of experience', () => {
      const data = {
        yearsOfExperience: -1,
      };

      const result = trainingProfileSchema.safeParse(data);
      expect(result.success).toBe(false);
    });
  });

  describe('nutritionHistorySchema', () => {
    it('validates nutrition history', () => {
      const data = {
        mealsPerDay: 4,
        waterIntakeOz: 80,
        supplements: ['whey protein', 'creatine'],
        dietaryRestrictions: ['gluten-free'],
        cuisinePreferences: ['Italian', 'Asian'],
      };

      const result = nutritionHistorySchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('rejects zero meals per day', () => {
      const data = {
        mealsPerDay: 0,
      };

      const result = nutritionHistorySchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('allows zero water intake', () => {
      const data = {
        waterIntakeOz: 0,
      };

      const result = nutritionHistorySchema.safeParse(data);
      expect(result.success).toBe(true);
    });
  });

  describe('lifestyleSchema', () => {
    it('validates lifestyle data', () => {
      const data = {
        occupation: 'Software engineer',
        hoursPerWeekWork: 40,
        sleepHoursPerNight: 8,
        stressLevel: 'moderate',
        alcoholConsumption: '2 drinks per week',
        smokerStatus: 'no',
      };

      const result = lifestyleSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('rejects invalid stress level', () => {
      const data = {
        stressLevel: 'extreme',
      };

      const result = lifestyleSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects sleep hours over 24', () => {
      const data = {
        sleepHoursPerNight: 25,
      };

      const result = lifestyleSchema.safeParse(data);
      expect(result.success).toBe(false);
    });
  });

  describe('goalsSchema', () => {
    it('validates goals data', () => {
      const data = {
        primaryGoal: 'Weight loss',
        secondaryGoal: 'Increase strength',
        timeframe: '12 weeks',
        barriers: ['Time', 'Motivation'],
        readinessLevel: 'high',
        expectations: 'Realistic about progress',
      };

      const result = goalsSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('rejects invalid readiness level', () => {
      const data = {
        readinessLevel: 'uncertain',
      };

      const result = goalsSchema.safeParse(data);
      expect(result.success).toBe(false);
    });
  });

  describe('intakeDataSchema', () => {
    it('validates complete intake form', () => {
      const data = {
        personalInfo: { firstName: 'John', weight: 180 },
        healthHistory: { conditions: ['diabetes'] },
        trainingProfile: { yearsOfExperience: 3 },
        goals: { primaryGoal: 'Weight loss' },
      };

      const result = intakeDataSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('allows partial form', () => {
      const data = {
        personalInfo: { firstName: 'John' },
      };

      const result = intakeDataSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('allows empty form', () => {
      const data = {};

      const result = intakeDataSchema.safeParse(data);
      expect(result.success).toBe(true);
    });
  });

  describe('validateIntakeSection', () => {
    it('validates personal info section', () => {
      const result = validateIntakeSection('personal_info', {
        firstName: 'John',
        weight: 180,
      });

      expect(result).toBe(true);
    });

    it('returns false for invalid data', () => {
      const result = validateIntakeSection('personal_info', {
        weight: 'invalid',
      });

      expect(result).toBe(false);
    });

    it('throws error for unknown section', () => {
      expect(() => {
        validateIntakeSection('unknown', {});
      }).toThrow('Unknown intake section');
    });
  });

  describe('validateIntakeSubmission', () => {
    it('returns valid for complete form', () => {
      const data = {
        personalInfo: { firstName: 'John' },
        healthHistory: { conditions: ['diabetes'] },
        goals: { primaryGoal: 'Weight loss' },
      };

      const result = validateIntakeSubmission(data);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual({});
    });

    it('returns errors for invalid data', () => {
      const data = {
        personalInfo: { weight: 'invalid' },
        trainingProfile: { yearsOfExperience: -5 },
      };

      const result = validateIntakeSubmission(data);
      expect(result.valid).toBe(false);
      expect(Object.keys(result.errors).length).toBeGreaterThan(0);
    });

    it('returns empty form as valid', () => {
      const result = validateIntakeSubmission({});
      expect(result.valid).toBe(true);
    });
  });

  describe('getSectionErrors', () => {
    it('returns empty array for valid section', () => {
      const errors = getSectionErrors('personal_info', {
        firstName: 'John',
      });

      expect(errors).toEqual([]);
    });

    it('returns error messages for invalid data', () => {
      const errors = getSectionErrors('personal_info', {
        weight: 'invalid',
      });

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].toLowerCase()).toContain('expected number');
    });

    it('throws error for unknown section', () => {
      expect(() => {
        getSectionErrors('unknown', {});
      }).toThrow('Unknown intake section');
    });
  });
});
