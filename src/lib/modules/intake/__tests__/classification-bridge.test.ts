import { bridgeIntakeToClassificationInput } from '../classification-bridge';
import { classifyClient } from '@/lib/modules/classification/engine';
import {
  ClassificationType,
  TrainingSplit,
} from '@/lib/modules/classification/types';
import type { IntakeData } from '../types';

describe('bridgeIntakeToClassificationInput', () => {
  it('parses training frequency and maps the split', () => {
    const data: IntakeData = {
      trainingProfile: {
        frequency: '5 days per week',
        split: 'body_part_split',
        yearsOfExperience: 4,
      },
    };
    const input = bridgeIntakeToClassificationInput(data);
    expect(input.training_frequency).toBe(5);
    expect(input.training_split).toBe(TrainingSplit.BODY_PART_SPLIT);
    expect(input.training_years).toBe(4);
  });

  it('defaults training data safely when absent', () => {
    const input = bridgeIntakeToClassificationInput({});
    expect(input.training_frequency).toBe(3);
    expect(input.training_split).toBe(TrainingSplit.OTHER);
    expect(input.training_years).toBe(0);
    expect(input.glp1_active).toBeUndefined();
  });

  it('carries the medication section into GLP-1 fields', () => {
    const data: IntakeData = {
      medication: {
        onGlp1: true,
        medicationName: 'tirzepatide',
        currentDose: '5mg',
        appetiteSuppression: 'moderate',
        prescriberSupervised: true,
      },
    };
    const input = bridgeIntakeToClassificationInput(data);
    expect(input.glp1_active).toBe(true);
    expect(input.glp1_medication).toBe('tirzepatide');
    // End-to-end: a bridged GLP-1 intake classifies to RECOMP_ON_PROTOCOL.
    expect(classifyClient(input).classification).toBe(
      ClassificationType.RECOMP_ON_PROTOCOL
    );
  });

  it('a non-GLP-1 intake classifies to STANDARD_BODY_RECOMP', () => {
    const input = bridgeIntakeToClassificationInput({
      trainingProfile: { frequency: '3 days per week', split: 'upper_lower' },
      medication: { onGlp1: false },
    });
    expect(classifyClient(input).classification).toBe(
      ClassificationType.STANDARD_BODY_RECOMP
    );
  });
});
