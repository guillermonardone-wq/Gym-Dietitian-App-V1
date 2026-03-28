import {
  MacroInput,
  MacroResult,
  MacroInputSchema,
  BiologicalSex,
  ActivityLevel,
  PrimaryGoal,
  ACTIVITY_MULTIPLIERS,
} from './types';

export { BiologicalSex, ActivityLevel, PrimaryGoal } from './types';

/**
 * Convert pounds to kilograms
 */
function lbsToKg(lbs: number): number {
  return lbs / 2.20462;
}

/**
 * Convert feet and inches to centimeters
 */
function feetInchesToCm(feet: number, inches: number): number {
  return (feet * 12 + inches) * 2.54;
}

/**
 * Calculate BMR using Mifflin-St Jeor equation
 * Male: (10 × weightKg) + (6.25 × heightCm) - (5 × age) + 5
 * Female: (10 × weightKg) + (6.25 × heightCm) - (5 × age) - 161
 */
function calculateBMR(
  sex: BiologicalSex,
  weightLbs: number,
  heightFeet: number,
  heightInches: number,
  age: number
): number {
  const weightKg = lbsToKg(weightLbs);
  const heightCm = feetInchesToCm(heightFeet, heightInches);

  const baseCalc =
    10 * weightKg + 6.25 * heightCm - 5 * age;

  if (sex === BiologicalSex.MALE) {
    return baseCalc + 5;
  } else {
    return baseCalc - 161;
  }
}

/**
 * Calculate protein requirement
 * 1g per pound bodyweight with overrides:
 * - Under 130 lbs: 0.95g/lb
 * - Over 200 lbs: use goal weight (or 200 if no goal weight)
 */
function calculateProtein(
  weightLbs: number,
  goalWeightLbs?: number
): number {
  let proteinPerLb = 1.0;
  let adjustedWeight = weightLbs;

  if (weightLbs < 130) {
    proteinPerLb = 0.95;
  } else if (weightLbs > 200) {
    // Use goal weight if provided, otherwise cap at 200
    adjustedWeight = goalWeightLbs || 200;
  }

  return adjustedWeight * proteinPerLb;
}

/**
 * Calculate fat requirement
 * 27.5% of total calories (middle of 25-30% range)
 */
function calculateFat(targetCalories: number): number {
  return (targetCalories * 0.275) / 9;
}

/**
 * Calculate carbs (flexible macro)
 * carbs_g = (targetCalories - (protein_g * 4) - (fat_g * 9)) / 4
 */
function calculateCarbs(
  targetCalories: number,
  proteinGrams: number,
  fatGrams: number
): number {
  const carbCalories =
    targetCalories - proteinGrams * 4 - fatGrams * 9;
  return carbCalories / 4;
}

/**
 * Round to specified decimal places
 */
function round(num: number, decimals: number): number {
  return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
}

/**
 * Adjust carbs by ±1-2g to balance macros to target calories (±10 cal tolerance)
 */
function balanceMacros(
  proteinGrams: number,
  fatGrams: number,
  targetCalories: number
): number {
  let carbGrams = calculateCarbs(targetCalories, proteinGrams, fatGrams);

  for (let adjustment = 0; adjustment <= 2; adjustment++) {
    const testCarbsHigh = carbGrams + adjustment;
    const checkHigh = proteinGrams * 4 + testCarbsHigh * 4 + fatGrams * 9;

    if (Math.abs(checkHigh - targetCalories) <= 10) {
      return testCarbsHigh;
    }

    const testCarbsLow = carbGrams - adjustment;
    const checkLow = proteinGrams * 4 + testCarbsLow * 4 + fatGrams * 9;

    if (Math.abs(checkLow - targetCalories) <= 10) {
      return testCarbsLow;
    }
  }

  return carbGrams;
}

/**
 * Deterministic macro calculation engine (Mifflin-St Jeor with Sandra's overrides)
 *
 * @param input - Client measurements and goal parameters
 * @returns Complete macro breakdown with validation
 */
export function calcMacros(input: MacroInput): MacroResult {
  // Validate input
  const validatedInput = MacroInputSchema.parse(input);

  // Step 1: Calculate BMR
  const bmr = calculateBMR(
    validatedInput.biological_sex,
    validatedInput.weight_lbs,
    validatedInput.height_feet,
    validatedInput.height_inches,
    validatedInput.age
  );

  // Step 2: Calculate TDEE (both sedentary and active)
  const sedentaryTdee = bmr * ACTIVITY_MULTIPLIERS[ActivityLevel.SEDENTARY];
  const activityMultiplier =
    ACTIVITY_MULTIPLIERS[validatedInput.activity_level];
  const activeTdee = bmr * activityMultiplier;

  // Step 3: Calculate calorie target based on goal
  let targetCalories: number;
  switch (validatedInput.primary_goal) {
    case PrimaryGoal.FAT_LOSS:
      targetCalories = activeTdee - 400; // middle of 300-500 range
      break;
    case PrimaryGoal.BODY_RECOMP:
      targetCalories = activeTdee - 400; // same as fat loss
      break;
    case PrimaryGoal.MAINTENANCE:
      targetCalories = activeTdee;
      break;
    case PrimaryGoal.MUSCLE_GAIN:
      targetCalories = activeTdee + 250; // middle of 200-300 range
      break;
  }

  // Step 4: Calculate protein (fixed daily)
  const proteinGrams = calculateProtein(
    validatedInput.weight_lbs,
    validatedInput.goal_weight_lbs
  );

  // Step 5: Calculate fat floor (fixed daily)
  const fatGrams = calculateFat(targetCalories);

  // Step 6: Calculate carbs (flexible macro) with balancing
  let carbGrams = balanceMacros(
    proteinGrams,
    fatGrams,
    targetCalories
  );

  // Round appropriately
  const bmrRounded = Math.round(bmr);
  const sedentaryTdeeRounded = Math.round(sedentaryTdee);
  const activeTdeeRounded = Math.round(activeTdee);
  const targetCaloriesRounded = Math.round(targetCalories);
  const proteinRounded = round(proteinGrams, 1);
  const fatRounded = round(fatGrams, 1);
  const carbRounded = round(carbGrams, 1);

  // Step 7: Validation check
  const checkCalories = round(
    proteinRounded * 4 + carbRounded * 4 + fatRounded * 9,
    0
  );
  const checkPasses = Math.abs(checkCalories - targetCaloriesRounded) <= 10;

  return {
    bmr: bmrRounded,
    sedentary_tdee: sedentaryTdeeRounded,
    active_tdee: activeTdeeRounded,
    target_calories: targetCaloriesRounded,
    protein_grams: proteinRounded,
    fat_grams: fatRounded,
    carb_grams: carbRounded,
    check_calories: checkCalories,
    check_passes: checkPasses,
  };
}
