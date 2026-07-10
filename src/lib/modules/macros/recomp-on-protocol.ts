import { z } from 'zod';
import { AppetiteSuppression } from '@/lib/modules/classification/types';
import { BiologicalSex } from './types';

/**
 * RECOMP_ON_PROTOCOL macro profile (M2).
 *
 * Clients on a GLP-1 receptor agonist are already in a medication-driven
 * caloric deficit. Meaningful lean-mass loss is well documented on these
 * agents — roughly 25-40% of total weight lost in the pivotal trials came
 * from lean mass (STEP-1, semaglutide, NEJM 2021; SURMOUNT-1, tirzepatide,
 * NEJM 2022). The engine's job here is therefore NOT to add another cut but
 * to set a protective FLOOR: enough protein and enough total energy to
 * preserve lean mass while appetite suppression does the deficit work.
 *
 * Protein target: 1.2-1.6 g/kg/day. The upper end (1.6) is the default for
 * strength-training clients; 1.2 is the floor. This range reflects the
 * protein-during-energy-restriction consensus for lean-mass retention (ISSN
 * position stand on protein and exercise, JISSN 2017; higher-protein intakes
 * preserve fat-free mass during caloric restriction).
 *
 * Per-meal protein minimum: 25-30 g of high-quality protein per eating
 * occasion, the amount needed to reach the ~2.5-3 g leucine threshold that
 * maximally stimulates muscle protein synthesis (Moore et al., 2015;
 * per-meal MPS ceiling literature). Appetite suppression makes hitting daily
 * protein hard, so we scale MEAL COUNT down (and add fortified options)
 * rather than shrinking the protein target.
 */

// --- Protein constants -----------------------------------------------------
/** Default g/kg for strength-training clients (upper end of the 1.2-1.6 range). */
export const PROTEIN_G_PER_KG_STRENGTH = 1.6;
/** Floor g/kg for non-strength-training clients. */
export const PROTEIN_G_PER_KG_FLOOR = 1.2;
/** Minimum high-quality protein per meal to clear the MPS leucine threshold. */
export const PER_MEAL_PROTEIN_MIN_G = 25;
/** Target protein per meal (upper end of the 25-30 g range). */
export const PER_MEAL_PROTEIN_TARGET_G = 30;

// --- Energy constants ------------------------------------------------------
/**
 * Conservative deficit applied to maintenance when a TDEE estimate is
 * available — deliberately smaller than the standard-recomp 400 kcal cut,
 * because the medication already produces the deficit.
 */
export const CONSERVATIVE_DEFICIT_KCAL = 200;
/** Absolute per-day calorie floors; never program below these. */
export const CALORIE_FLOOR_FEMALE = 1200;
export const CALORIE_FLOOR_MALE = 1500;

// --- Meal-count constants --------------------------------------------------
export const BASE_MEAL_COUNT = 4;
export const REDUCED_MEAL_COUNT = 3;

const LBS_PER_KG = 2.20462;

export type RecompOnProtocolInput = {
  weight_kg?: number;
  weight_lbs?: number;
  strength_training: boolean;
  appetite_suppression?: AppetiteSuppression;
  /** Optional maintenance/TDEE estimate in kcal (e.g. from calcMacros). */
  maintenance_calories?: number;
  /** Used only to pick the absolute calorie floor. Defaults to the lower (female) floor. */
  biological_sex?: BiologicalSex;
  /** Whether the client provided a current GLP-1 dose. Missing -> review flag. */
  glp1_dose_provided?: boolean;
};

export type RecompOnProtocolMacros = {
  protein_g: number;
  protein_g_per_kg: number;
  per_meal_protein_min_g: number;
  per_meal_protein_target_g: number;
  meal_count: number;
  fortified_options: boolean;
  calorie_floor: number;
  /** Non-fatal issues for Sandra to reconcile before locking the guide. */
  review_flags: string[];
};

export const RecompOnProtocolInputSchema = z
  .object({
    weight_kg: z.number().positive().optional(),
    weight_lbs: z.number().positive().optional(),
    strength_training: z.boolean(),
    appetite_suppression: z.nativeEnum(AppetiteSuppression).optional(),
    maintenance_calories: z.number().positive().optional(),
    biological_sex: z.nativeEnum(BiologicalSex).optional(),
    glp1_dose_provided: z.boolean().optional(),
  })
  .refine((v) => v.weight_kg !== undefined || v.weight_lbs !== undefined, {
    message: 'Either weight_kg or weight_lbs is required',
  });

function resolveWeightKg(input: RecompOnProtocolInput): number {
  if (input.weight_kg !== undefined) return input.weight_kg;
  return (input.weight_lbs as number) / LBS_PER_KG;
}

function mealPlan(severity: AppetiteSuppression | undefined): {
  meal_count: number;
  fortified: boolean;
} {
  switch (severity) {
    case AppetiteSuppression.MILD:
      return { meal_count: BASE_MEAL_COUNT, fortified: false };
    case AppetiteSuppression.MODERATE:
      // 4 meals -> 3 + fortified options (protein-dense shakes/additions)
      return { meal_count: REDUCED_MEAL_COUNT, fortified: true };
    case AppetiteSuppression.SEVERE:
      // Hold at 3 meals (never below, or per-meal protein target is unachievable)
      // but lean hard on fortified options to reach the daily protein floor.
      return { meal_count: REDUCED_MEAL_COUNT, fortified: true };
    default:
      // Unknown severity: default to the base plan and flag for review.
      return { meal_count: BASE_MEAL_COUNT, fortified: false };
  }
}

/**
 * Deterministic RECOMP_ON_PROTOCOL macro floor.
 *
 * @param input - weight (kg or lbs), training status, appetite suppression,
 *                 optional maintenance calories and sex
 * @returns protein target, per-meal protein minimums, meal count / fortified
 *          flag, an energy floor, and any review flags for Sandra
 */
export function calcRecompOnProtocolMacros(
  input: RecompOnProtocolInput
): RecompOnProtocolMacros {
  const validated = RecompOnProtocolInputSchema.parse(input);
  const reviewFlags: string[] = [];

  const weightKg = resolveWeightKg(validated);

  // Protein target: default 1.6 g/kg for strength-training clients, floor 1.2.
  const proteinPerKg = validated.strength_training
    ? PROTEIN_G_PER_KG_STRENGTH
    : PROTEIN_G_PER_KG_FLOOR;
  const proteinG = Math.round(weightKg * proteinPerKg);

  // Meal architecture scales with appetite suppression, not protein.
  const { meal_count, fortified } = mealPlan(validated.appetite_suppression);
  if (validated.appetite_suppression === undefined) {
    reviewFlags.push(
      'Appetite suppression severity not reported; defaulted to a 4-meal plan.'
    );
  }

  // Energy floor: protective minimum, not a cut.
  const absoluteFloor =
    validated.biological_sex === BiologicalSex.MALE
      ? CALORIE_FLOOR_MALE
      : CALORIE_FLOOR_FEMALE;
  if (validated.biological_sex === undefined) {
    reviewFlags.push(
      'Biological sex not provided; used the conservative (lower) calorie floor.'
    );
  }

  let calorieFloor: number;
  if (validated.maintenance_calories !== undefined) {
    calorieFloor = Math.max(
      absoluteFloor,
      Math.round(validated.maintenance_calories - CONSERVATIVE_DEFICIT_KCAL)
    );
  } else {
    calorieFloor = absoluteFloor;
    reviewFlags.push(
      'Maintenance/TDEE estimate unavailable; used the absolute calorie floor.'
    );
  }

  // Missing dose data -> safe defaults were used above; flag for Sandra.
  if (validated.glp1_dose_provided === false) {
    reviewFlags.push(
      'GLP-1 dose not provided; macro floor computed from safe defaults — confirm with client.'
    );
  }

  // Very low body weight boundary: if the daily protein target cannot cover
  // the per-meal minimum across every meal, the meal count and protein target
  // conflict. Surface it rather than silently under- or over-feeding protein.
  if (proteinG < meal_count * PER_MEAL_PROTEIN_MIN_G) {
    reviewFlags.push(
      `Low daily protein target (${proteinG} g) cannot meet the ${PER_MEAL_PROTEIN_MIN_G} g/meal minimum across ${meal_count} meals; Sandra to reconcile meal count.`
    );
  }

  return {
    protein_g: proteinG,
    protein_g_per_kg: proteinPerKg,
    per_meal_protein_min_g: PER_MEAL_PROTEIN_MIN_G,
    per_meal_protein_target_g: PER_MEAL_PROTEIN_TARGET_G,
    meal_count,
    fortified_options: fortified,
    calorie_floor: calorieFloor,
    review_flags: reviewFlags,
  };
}
