import {
  calcRecompOnProtocolMacros,
  CALORIE_FLOOR_FEMALE,
  CALORIE_FLOOR_MALE,
  CONSERVATIVE_DEFICIT_KCAL,
  PER_MEAL_PROTEIN_MIN_G,
  PROTEIN_G_PER_KG_FLOOR,
  PROTEIN_G_PER_KG_STRENGTH,
} from '../recomp-on-protocol';
import { AppetiteSuppression } from '@/lib/modules/classification/types';
import { BiologicalSex } from '../types';

describe('RECOMP_ON_PROTOCOL macro profile', () => {
  it('anchors protein at 1.6 g/kg for strength-training clients', () => {
    const result = calcRecompOnProtocolMacros({
      weight_kg: 80,
      strength_training: true,
      appetite_suppression: AppetiteSuppression.MILD,
      biological_sex: BiologicalSex.MALE,
      maintenance_calories: 2400,
    });
    expect(result.protein_g_per_kg).toBe(PROTEIN_G_PER_KG_STRENGTH);
    expect(result.protein_g).toBe(128); // 80 * 1.6
  });

  it('uses the 1.2 g/kg floor for non-strength-training clients', () => {
    const result = calcRecompOnProtocolMacros({
      weight_kg: 80,
      strength_training: false,
      appetite_suppression: AppetiteSuppression.MILD,
      biological_sex: BiologicalSex.MALE,
      maintenance_calories: 2400,
    });
    expect(result.protein_g_per_kg).toBe(PROTEIN_G_PER_KG_FLOOR);
    expect(result.protein_g).toBe(96); // 80 * 1.2
  });

  it('accepts weight in pounds and converts to kg', () => {
    const result = calcRecompOnProtocolMacros({
      weight_lbs: 176.37, // ~80 kg
      strength_training: true,
      appetite_suppression: AppetiteSuppression.MILD,
    });
    expect(result.protein_g).toBe(128);
  });

  it('scales meal count down and enables fortified options as suppression rises', () => {
    const base = {
      weight_kg: 80,
      strength_training: true,
      biological_sex: BiologicalSex.MALE as const,
      maintenance_calories: 2400,
    };
    const mild = calcRecompOnProtocolMacros({
      ...base,
      appetite_suppression: AppetiteSuppression.MILD,
    });
    const moderate = calcRecompOnProtocolMacros({
      ...base,
      appetite_suppression: AppetiteSuppression.MODERATE,
    });
    const severe = calcRecompOnProtocolMacros({
      ...base,
      appetite_suppression: AppetiteSuppression.SEVERE,
    });

    expect(mild.meal_count).toBe(4);
    expect(mild.fortified_options).toBe(false);
    expect(moderate.meal_count).toBe(3);
    expect(moderate.fortified_options).toBe(true);
    expect(severe.meal_count).toBe(3);
    expect(severe.fortified_options).toBe(true);

    // Protein target is unchanged by suppression (meal count absorbs it).
    expect(mild.protein_g).toBe(moderate.protein_g);
    expect(moderate.protein_g).toBe(severe.protein_g);
  });

  it('derives a conservative calorie floor from maintenance (200 kcal, not 400)', () => {
    const result = calcRecompOnProtocolMacros({
      weight_kg: 80,
      strength_training: true,
      appetite_suppression: AppetiteSuppression.MODERATE,
      biological_sex: BiologicalSex.MALE,
      maintenance_calories: 2400,
    });
    expect(result.calorie_floor).toBe(2400 - CONSERVATIVE_DEFICIT_KCAL);
  });

  it('never floors below the absolute sex-specific minimum', () => {
    const result = calcRecompOnProtocolMacros({
      weight_kg: 55,
      strength_training: false,
      appetite_suppression: AppetiteSuppression.SEVERE,
      biological_sex: BiologicalSex.FEMALE,
      maintenance_calories: 1300, // 1300 - 200 = 1100, below the 1200 floor
    });
    expect(result.calorie_floor).toBe(CALORIE_FLOOR_FEMALE);
  });

  it('uses the male floor for male clients', () => {
    const result = calcRecompOnProtocolMacros({
      weight_kg: 70,
      strength_training: false,
      appetite_suppression: AppetiteSuppression.SEVERE,
      biological_sex: BiologicalSex.MALE,
      maintenance_calories: 1550, // 1550 - 200 = 1350, below the 1500 floor
    });
    expect(result.calorie_floor).toBe(CALORIE_FLOOR_MALE);
  });

  it('flags severe suppression at very low body weight where per-meal protein cannot be met', () => {
    // 40 kg, non-strength -> 48 g protein; 3 meals * 25 g = 75 g minimum > 48 g
    const result = calcRecompOnProtocolMacros({
      weight_kg: 40,
      strength_training: false,
      appetite_suppression: AppetiteSuppression.SEVERE,
      biological_sex: BiologicalSex.FEMALE,
      maintenance_calories: 1600,
    });
    expect(result.protein_g).toBeLessThan(result.meal_count * PER_MEAL_PROTEIN_MIN_G);
    expect(result.review_flags.join(' ')).toContain('cannot meet');
  });

  it('falls back to safe defaults and flags when dose, severity, sex, and TDEE are missing', () => {
    const result = calcRecompOnProtocolMacros({
      weight_kg: 75,
      strength_training: true,
      glp1_dose_provided: false,
    });
    // Safe defaults: 4 meals, female (lower) calorie floor, protein still computed.
    expect(result.meal_count).toBe(4);
    expect(result.calorie_floor).toBe(CALORIE_FLOOR_FEMALE);
    expect(result.protein_g).toBe(120); // 75 * 1.6
    const flags = result.review_flags.join(' ');
    expect(flags).toContain('dose not provided');
    expect(flags).toContain('Appetite suppression severity not reported');
    expect(flags).toContain('Biological sex not provided');
    expect(flags).toContain('Maintenance/TDEE estimate unavailable');
  });

  it('requires a weight input', () => {
    expect(() =>
      calcRecompOnProtocolMacros({ strength_training: true } as never)
    ).toThrow();
  });

  it('is deterministic', () => {
    const input = {
      weight_kg: 82,
      strength_training: true,
      appetite_suppression: AppetiteSuppression.MODERATE,
      biological_sex: BiologicalSex.MALE,
      maintenance_calories: 2500,
    };
    expect(calcRecompOnProtocolMacros(input)).toEqual(
      calcRecompOnProtocolMacros(input)
    );
  });
});
