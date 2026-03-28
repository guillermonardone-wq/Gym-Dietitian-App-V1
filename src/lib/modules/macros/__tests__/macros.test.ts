import { calcMacros } from '../engine';
import { BiologicalSex, ActivityLevel, PrimaryGoal, MacroInput } from '../types';

describe('Macro Calculation Engine', () => {
  /**
   * Test 1: Female, 150lbs, 5'5", 30yrs, moderately_active, fat_loss
   * Verify BMR, TDEE, protein=150g, verify fat/carb split, verify check passes
   */
  it('Test 1: Female, 150lbs, 5\'5", 30yrs, moderately_active, fat_loss', () => {
    const input: MacroInput = {
      biological_sex: BiologicalSex.FEMALE,
      weight_lbs: 150,
      height_feet: 5,
      height_inches: 5,
      age: 30,
      activity_level: ActivityLevel.MODERATELY_ACTIVE,
      primary_goal: PrimaryGoal.FAT_LOSS,
    };

    const result = calcMacros(input);

    // Verify BMR within ±5 cal
    // Female: (10 × 68.04kg) + (6.25 × 165.1cm) - (5 × 30) - 161
    // = 680.4 + 1031.875 - 150 - 161 = 1401.275
    expect(result.bmr).toBeGreaterThanOrEqual(1396);
    expect(result.bmr).toBeLessThanOrEqual(1406);

    // Verify TDEE values exist and are reasonable
    expect(result.sedentary_tdee).toBeGreaterThan(result.bmr);
    expect(result.active_tdee).toBeGreaterThan(result.sedentary_tdee);

    // Verify fat_loss target = activeTDEE - 400
    expect(result.target_calories).toBeLessThan(result.active_tdee);
    expect(Math.abs(result.target_calories - (result.active_tdee - 400))).toBeLessThanOrEqual(
      1
    );

    // Verify protein = 150g (1g per pound at 150 lbs)
    expect(result.protein_grams).toBeCloseTo(150, 2);

    // Verify fat = 27.5% of target calories
    const expectedFat = (result.target_calories * 0.275) / 9;
    expect(result.fat_grams).toBeCloseTo(expectedFat, 1);

    // Verify carbs are positive and reasonable
    expect(result.carb_grams).toBeGreaterThan(0);

    // Verify check passes
    expect(result.check_passes).toBe(true);
    expect(Math.abs(result.check_calories - result.target_calories)).toBeLessThanOrEqual(10);
  });

  /**
   * Test 2: Male, 180lbs, 5'10", 28yrs, very_active, muscle_gain
   * Verify all outputs
   */
  it('Test 2: Male, 180lbs, 5\'10", 28yrs, very_active, muscle_gain', () => {
    const input: MacroInput = {
      biological_sex: BiologicalSex.MALE,
      weight_lbs: 180,
      height_feet: 5,
      height_inches: 10,
      age: 28,
      activity_level: ActivityLevel.VERY_ACTIVE,
      primary_goal: PrimaryGoal.MUSCLE_GAIN,
    };

    const result = calcMacros(input);

    // Verify BMR within ±5 cal
    // Male: (10 × 81.65kg) + (6.25 × 177.8cm) - (5 × 28) + 5
    // = 816.5 + 1111.25 - 140 + 5 = 1792.75
    expect(result.bmr).toBeGreaterThanOrEqual(1788);
    expect(result.bmr).toBeLessThanOrEqual(1798);

    // Verify very_active multiplier (1.725)
    expect(Math.abs(result.active_tdee - Math.round(result.bmr * 1.725))).toBeLessThanOrEqual(1);

    // Verify muscle_gain target = activeTDEE + 250
    expect(result.target_calories).toBeGreaterThan(result.active_tdee);
    expect(Math.abs(result.target_calories - (result.active_tdee + 250))).toBeLessThanOrEqual(1);

    // Verify protein = 180g (1g per pound at 180 lbs)
    expect(result.protein_grams).toBeCloseTo(180, 2);

    // Verify fat is 27.5% of target
    const expectedFat = (result.target_calories * 0.275) / 9;
    expect(result.fat_grams).toBeCloseTo(expectedFat, 1);

    // Verify check passes
    expect(result.check_passes).toBe(true);
    expect(Math.abs(result.check_calories - result.target_calories)).toBeLessThanOrEqual(10);
  });

  /**
   * Test 3: Female, 120lbs (under 130), 5'2", 25yrs, lightly_active, body_recomp
   * Verify protein uses 0.95g/lb
   */
  it('Test 3: Female, 120lbs (under 130), 5\'2", 25yrs, lightly_active, body_recomp', () => {
    const input: MacroInput = {
      biological_sex: BiologicalSex.FEMALE,
      weight_lbs: 120,
      height_feet: 5,
      height_inches: 2,
      age: 25,
      activity_level: ActivityLevel.LIGHTLY_ACTIVE,
      primary_goal: PrimaryGoal.BODY_RECOMP,
    };

    const result = calcMacros(input);

    // Verify protein = 120 × 0.95 = 114g
    expect(result.protein_grams).toBeCloseTo(114, 1);

    // Verify lightly_active multiplier (1.375)
    expect(Math.abs(result.active_tdee - Math.round(result.bmr * 1.375))).toBeLessThanOrEqual(1);

    // Verify body_recomp target = activeTDEE - 400
    expect(Math.abs(result.target_calories - (result.active_tdee - 400))).toBeLessThanOrEqual(1);

    // Verify fat is 27.5% of target
    const expectedFat = (result.target_calories * 0.275) / 9;
    expect(result.fat_grams).toBeCloseTo(expectedFat, 1);

    // Verify check passes
    expect(result.check_passes).toBe(true);
    expect(Math.abs(result.check_calories - result.target_calories)).toBeLessThanOrEqual(10);
  });

  /**
   * Test 4: Male, 220lbs (over 200), 6'0", 35yrs, moderately_active, fat_loss, goalWeight=190
   * Verify protein uses goal weight
   */
  it('Test 4: Male, 220lbs (over 200), 6\'0", 35yrs, moderately_active, fat_loss, goalWeight=190', () => {
    const input: MacroInput = {
      biological_sex: BiologicalSex.MALE,
      weight_lbs: 220,
      height_feet: 6,
      height_inches: 0,
      age: 35,
      activity_level: ActivityLevel.MODERATELY_ACTIVE,
      primary_goal: PrimaryGoal.FAT_LOSS,
      goal_weight_lbs: 190,
    };

    const result = calcMacros(input);

    // Verify protein = 190g (uses goal weight, not current 220)
    expect(result.protein_grams).toBeCloseTo(190, 1);

    // Verify moderately_active multiplier (1.55)
    expect(Math.abs(result.active_tdee - Math.round(result.bmr * 1.55))).toBeLessThanOrEqual(1);

    // Verify fat_loss target = activeTDEE - 400
    expect(Math.abs(result.target_calories - (result.active_tdee - 400))).toBeLessThanOrEqual(1);

    // Verify fat is 27.5% of target
    const expectedFat = (result.target_calories * 0.275) / 9;
    expect(result.fat_grams).toBeCloseTo(expectedFat, 1);

    // Verify check passes
    expect(result.check_passes).toBe(true);
    expect(Math.abs(result.check_calories - result.target_calories)).toBeLessThanOrEqual(10);
  });

  /**
   * Test 5: Female, 200lbs (at boundary), 5'7", 40yrs, sedentary, maintenance
   * Verify boundary handling
   */
  it('Test 5: Female, 200lbs (at boundary), 5\'7", 40yrs, sedentary, maintenance', () => {
    const input: MacroInput = {
      biological_sex: BiologicalSex.FEMALE,
      weight_lbs: 200,
      height_feet: 5,
      height_inches: 7,
      age: 40,
      activity_level: ActivityLevel.SEDENTARY,
      primary_goal: PrimaryGoal.MAINTENANCE,
    };

    const result = calcMacros(input);

    // Verify protein = 1g per pound (boundary: exactly 200, not over)
    expect(result.protein_grams).toBeCloseTo(200, 1);

    // Verify sedentary multiplier (1.2)
    expect(Math.abs(result.sedentary_tdee - Math.round(result.bmr * 1.2))).toBeLessThanOrEqual(1);

    // Verify maintenance target = activeTDEE (sedentary)
    expect(result.active_tdee).toBeCloseTo(result.sedentary_tdee, 0);
    // Maintenance target equals active TDEE (both independently rounded, so allow ±1)
    expect(Math.abs(result.target_calories - result.active_tdee)).toBeLessThanOrEqual(1);

    // Verify fat is 27.5% of target
    const expectedFat = (result.target_calories * 0.275) / 9;
    expect(result.fat_grams).toBeCloseTo(expectedFat, 1);

    // Verify carbs are positive
    expect(result.carb_grams).toBeGreaterThan(0);

    // Verify check passes
    expect(result.check_passes).toBe(true);
    expect(Math.abs(result.check_calories - result.target_calories)).toBeLessThanOrEqual(10);
  });

  /**
   * Test 6: Edge case - verify over 200lbs without goal weight caps at 200
   * Male, 250lbs, 6'2", 32yrs, extremely_active, muscle_gain, no goal weight
   */
  it('Test 6: Male, 250lbs (over 200, no goal weight), 6\'2", 32yrs, extremely_active, muscle_gain', () => {
    const input: MacroInput = {
      biological_sex: BiologicalSex.MALE,
      weight_lbs: 250,
      height_feet: 6,
      height_inches: 2,
      age: 32,
      activity_level: ActivityLevel.EXTREMELY_ACTIVE,
      primary_goal: PrimaryGoal.MUSCLE_GAIN,
    };

    const result = calcMacros(input);

    // Verify protein = 200g (capped at 200, not 250)
    expect(result.protein_grams).toBeCloseTo(200, 1);

    // Verify extremely_active multiplier (1.9)
    expect(Math.abs(result.active_tdee - Math.round(result.bmr * 1.9))).toBeLessThanOrEqual(1);

    // Verify muscle_gain target = activeTDEE + 250
    expect(Math.abs(result.target_calories - (result.active_tdee + 250))).toBeLessThanOrEqual(1);

    // Verify check passes
    expect(result.check_passes).toBe(true);
    expect(Math.abs(result.check_calories - result.target_calories)).toBeLessThanOrEqual(10);
  });

  /**
   * Test 7: Verify all activity level multipliers work correctly
   */
  it('Test 7: Verify all activity level multipliers', () => {
    const baseInput: MacroInput = {
      biological_sex: BiologicalSex.MALE,
      weight_lbs: 200,
      height_feet: 6,
      height_inches: 0,
      age: 30,
      activity_level: ActivityLevel.SEDENTARY,
      primary_goal: PrimaryGoal.MAINTENANCE,
    };

    const multipliers = [
      { level: ActivityLevel.SEDENTARY, multiplier: 1.2 },
      { level: ActivityLevel.LIGHTLY_ACTIVE, multiplier: 1.375 },
      { level: ActivityLevel.MODERATELY_ACTIVE, multiplier: 1.55 },
      { level: ActivityLevel.VERY_ACTIVE, multiplier: 1.725 },
      { level: ActivityLevel.EXTREMELY_ACTIVE, multiplier: 1.9 },
    ];

    let previousTdee = 0;
    for (const { level, multiplier } of multipliers) {
      const result = calcMacros({
        ...baseInput,
        activity_level: level,
      });

      // BMR and TDEE are both rounded independently, so allow ±1 tolerance
      expect(Math.abs(result.active_tdee - Math.round(result.bmr * multiplier))).toBeLessThanOrEqual(1);
      expect(result.active_tdee).toBeGreaterThan(previousTdee);
      previousTdee = result.active_tdee;
    }
  });

  /**
   * Test 8: Verify all primary goals adjust calories correctly
   */
  it('Test 8: Verify all primary goals adjust calories correctly', () => {
    const baseInput: MacroInput = {
      biological_sex: BiologicalSex.FEMALE,
      weight_lbs: 160,
      height_feet: 5,
      height_inches: 6,
      age: 28,
      activity_level: ActivityLevel.MODERATELY_ACTIVE,
      primary_goal: PrimaryGoal.MAINTENANCE,
    };

    // Get baseline maintenance TDEE
    const maintenanceResult = calcMacros(baseInput);
    const activeTdee = maintenanceResult.active_tdee;

    // Fat loss should be lower
    const fatLossResult = calcMacros({
      ...baseInput,
      primary_goal: PrimaryGoal.FAT_LOSS,
    });
    expect(fatLossResult.target_calories).toBeCloseTo(activeTdee - 400, 0);
    expect(fatLossResult.target_calories).toBeLessThan(activeTdee);

    // Body recomp should be same as fat loss
    const bodyRecompResult = calcMacros({
      ...baseInput,
      primary_goal: PrimaryGoal.BODY_RECOMP,
    });
    expect(bodyRecompResult.target_calories).toBeCloseTo(fatLossResult.target_calories, 1);

    // Muscle gain should be higher
    const muscleGainResult = calcMacros({
      ...baseInput,
      primary_goal: PrimaryGoal.MUSCLE_GAIN,
    });
    expect(muscleGainResult.target_calories).toBeCloseTo(activeTdee + 250, 0);
    expect(muscleGainResult.target_calories).toBeGreaterThan(activeTdee);
  });

  /**
   * Test 9: Verify macro balance - carbs are flexible, protein and fat are fixed
   */
  it('Test 9: Verify macro structure (protein and fat fixed, carbs flexible)', () => {
    const input: MacroInput = {
      biological_sex: BiologicalSex.MALE,
      weight_lbs: 175,
      height_feet: 5,
      height_inches: 11,
      age: 26,
      activity_level: ActivityLevel.MODERATELY_ACTIVE,
      primary_goal: PrimaryGoal.BODY_RECOMP,
    };

    const result = calcMacros(input);

    // Protein should be fixed at 175g
    expect(result.protein_grams).toBeCloseTo(175, 1);

    // Fat should be fixed at 27.5% of target
    const expectedFat = (result.target_calories * 0.275) / 9;
    expect(result.fat_grams).toBeCloseTo(expectedFat, 1);

    // Carbs should be flexible and calculated to fill remaining calories
    const proteinCals = result.protein_grams * 4;
    const fatCals = result.fat_grams * 9;
    const carbCals = result.carb_grams * 4;
    const totalCals = proteinCals + fatCals + carbCals;

    // Macro check: (P*4)+(C*4)+(F*9) must equal target within ±10 cal (spec requirement)
    expect(Math.abs(totalCals - result.target_calories)).toBeLessThanOrEqual(10);
  });

  /**
   * Test 10: Verify decimal precision in outputs
   */
  it('Test 10: Verify decimal precision in outputs', () => {
    const input: MacroInput = {
      biological_sex: BiologicalSex.FEMALE,
      weight_lbs: 145.5,
      height_feet: 5,
      height_inches: 4,
      age: 31,
      activity_level: ActivityLevel.LIGHTLY_ACTIVE,
      primary_goal: PrimaryGoal.FAT_LOSS,
    };

    const result = calcMacros(input);

    // BMR, TDEE, target calories should be whole numbers
    expect(Number.isInteger(result.bmr)).toBe(true);
    expect(Number.isInteger(result.sedentary_tdee)).toBe(true);
    expect(Number.isInteger(result.active_tdee)).toBe(true);
    expect(Number.isInteger(result.target_calories)).toBe(true);

    // Macros should have 1 decimal place
    const hasOneDecimal = (num: number) => {
      const str = num.toString();
      const decimalPart = str.split('.')[1];
      return !decimalPart || decimalPart.length === 1;
    };

    expect(hasOneDecimal(result.protein_grams)).toBe(true);
    expect(hasOneDecimal(result.fat_grams)).toBe(true);
    expect(hasOneDecimal(result.carb_grams)).toBe(true);
  });
});
