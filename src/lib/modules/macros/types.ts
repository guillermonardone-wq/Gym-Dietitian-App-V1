import { z } from 'zod';

/**
 * Biological sex for BMR calculation
 */
export enum BiologicalSex {
  MALE = 'male',
  FEMALE = 'female',
}

/**
 * Activity level multiplier categories
 */
export enum ActivityLevel {
  SEDENTARY = 'sedentary',
  LIGHTLY_ACTIVE = 'lightly_active',
  MODERATELY_ACTIVE = 'moderately_active',
  VERY_ACTIVE = 'very_active',
  EXTREMELY_ACTIVE = 'extremely_active',
}

/**
 * Primary nutrition goal
 */
export enum PrimaryGoal {
  FAT_LOSS = 'fat_loss',
  BODY_RECOMP = 'body_recomp',
  MAINTENANCE = 'maintenance',
  MUSCLE_GAIN = 'muscle_gain',
}

/**
 * Input parameters for macro calculation
 */
export type MacroInput = {
  // Physical attributes
  biological_sex: BiologicalSex;
  weight_lbs: number;
  height_feet: number;
  height_inches: number;
  age: number;

  // Activity and goals
  activity_level: ActivityLevel;
  primary_goal: PrimaryGoal;

  // Optional goal weight (for people over 200 lbs)
  goal_weight_lbs?: number;
};

/**
 * Complete macro calculation result
 */
export type MacroResult = {
  // Energy expenditure metrics
  bmr: number; // Basal metabolic rate in calories
  sedentary_tdee: number; // TDEE at 1.2 multiplier
  active_tdee: number; // TDEE at activity level multiplier
  target_calories: number; // Goal calorie intake

  // Macronutrients
  protein_grams: number;
  fat_grams: number;
  carb_grams: number;

  // Validation
  check_calories: number; // (protein*4) + (carbs*4) + (fat*9)
  check_passes: boolean; // within ±10 calories
};

/**
 * Activity level multiplier mapping
 */
export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  [ActivityLevel.SEDENTARY]: 1.2,
  [ActivityLevel.LIGHTLY_ACTIVE]: 1.375,
  [ActivityLevel.MODERATELY_ACTIVE]: 1.55,
  [ActivityLevel.VERY_ACTIVE]: 1.725,
  [ActivityLevel.EXTREMELY_ACTIVE]: 1.9,
};

/**
 * Zod validation schema for macro input
 */
export const MacroInputSchema = z.object({
  biological_sex: z.nativeEnum(BiologicalSex),
  weight_lbs: z.number().positive(),
  height_feet: z.number().int().min(3).max(8),
  height_inches: z.number().int().min(0).max(11),
  age: z.number().int().min(18).max(120),
  activity_level: z.nativeEnum(ActivityLevel),
  primary_goal: z.nativeEnum(PrimaryGoal),
  goal_weight_lbs: z.number().positive().optional(),
});

/**
 * Zod validation schema for macro result
 */
export const MacroResultSchema = z.object({
  bmr: z.number().positive(),
  sedentary_tdee: z.number().positive(),
  active_tdee: z.number().positive(),
  target_calories: z.number().positive(),
  protein_grams: z.number().nonnegative(),
  fat_grams: z.number().nonnegative(),
  carb_grams: z.number().nonnegative(),
  check_calories: z.number().nonnegative(),
  check_passes: z.boolean(),
});
