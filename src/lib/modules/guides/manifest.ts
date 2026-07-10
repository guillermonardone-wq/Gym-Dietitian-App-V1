import { ClassificationType } from '@prisma/client';
import type { GuideManifest } from './types';

const GUIDE_MANIFESTS: Record<ClassificationType, GuideManifest> = {
  STANDARD_BODY_RECOMP: {
    classification: 'STANDARD_BODY_RECOMP',
    sections: [
      { id: 'cover', title: 'Cover', order: 1 },
      { id: 'roadmap', title: 'Roadmap', order: 2 },
      { id: 'checklist_macros', title: 'Checklist & Macros', order: 3 },
      { id: 'supplement_protocol', title: 'Supplement Protocol', order: 4 },
      { id: 'meal_builders_breakfast', title: 'Meal Builders: Breakfast', order: 5 },
      { id: 'meal_builders_lunch', title: 'Meal Builders: Lunch', order: 6 },
      { id: 'meal_builders_dinner', title: 'Meal Builders: Dinner', order: 7 },
      { id: 'meal_builders_snack1', title: 'Meal Builders: Snack 1', order: 8 },
      { id: 'meal_builders_snack2', title: 'Meal Builders: Snack 2', order: 9 },
      { id: 'meal_builders_evening', title: 'Meal Builders: Evening', order: 10 },
      { id: 'bonus_calories', title: 'Bonus Calories', order: 11 },
      { id: 'healthy_living_tips', title: 'Healthy Living Tips', order: 12 },
      { id: 'meal_prep', title: 'Meal Prep', order: 13 },
      { id: 'weekend_strategy', title: 'Weekend Strategy', order: 14 },
      { id: 'faq', title: 'FAQ', order: 15 },
      { id: 'contact', title: 'Contact', order: 16 },
    ],
  },
  ADVANCED_CARB_CYCLING: {
    classification: 'ADVANCED_CARB_CYCLING',
    sections: [
      { id: 'cover', title: 'Cover', order: 1 },
      { id: 'roadmap', title: 'Roadmap', order: 2 },
      { id: 'checklist_macros', title: 'Checklist & Macros', order: 3 },
      { id: 'meal_plan_overview', title: 'Meal Plan Overview Table', order: 4 },
      { id: 'supplement_protocol', title: 'Supplement Protocol', order: 5 },
      { id: 'meal_builders_high_day_breakfast', title: 'Meal Builders: High Day - Breakfast', order: 6 },
      { id: 'meal_builders_high_day_lunch', title: 'Meal Builders: High Day - Lunch', order: 7 },
      { id: 'meal_builders_high_day_dinner', title: 'Meal Builders: High Day - Dinner', order: 8 },
      { id: 'meal_builders_high_day_snack1', title: 'Meal Builders: High Day - Snack 1', order: 9 },
      { id: 'meal_builders_high_day_snack2', title: 'Meal Builders: High Day - Snack 2', order: 10 },
      { id: 'meal_builders_high_day_evening', title: 'Meal Builders: High Day - Evening', order: 11 },
      { id: 'meal_builders_medium_day_breakfast', title: 'Meal Builders: Medium Day - Breakfast', order: 12 },
      { id: 'meal_builders_medium_day_lunch', title: 'Meal Builders: Medium Day - Lunch', order: 13 },
      { id: 'meal_builders_medium_day_dinner', title: 'Meal Builders: Medium Day - Dinner', order: 14 },
      { id: 'meal_builders_medium_day_snack1', title: 'Meal Builders: Medium Day - Snack 1', order: 15 },
      { id: 'meal_builders_medium_day_snack2', title: 'Meal Builders: Medium Day - Snack 2', order: 16 },
      { id: 'meal_builders_medium_day_evening', title: 'Meal Builders: Medium Day - Evening', order: 17 },
      { id: 'meal_builders_low_day_breakfast', title: 'Meal Builders: Low Day - Breakfast', order: 18 },
      { id: 'meal_builders_low_day_lunch', title: 'Meal Builders: Low Day - Lunch', order: 19 },
      { id: 'meal_builders_low_day_dinner', title: 'Meal Builders: Low Day - Dinner', order: 20 },
      { id: 'meal_builders_low_day_snack1', title: 'Meal Builders: Low Day - Snack 1', order: 21 },
      { id: 'meal_builders_low_day_snack2', title: 'Meal Builders: Low Day - Snack 2', order: 22 },
      { id: 'meal_builders_low_day_evening', title: 'Meal Builders: Low Day - Evening', order: 23 },
      { id: 'carb_cycle_calendar', title: 'Carb Cycle Calendar', order: 24 },
      { id: 'bonus_calories', title: 'Bonus Calories', order: 25 },
      { id: 'healthy_living_tips', title: 'Healthy Living Tips', order: 26 },
      { id: 'meal_prep', title: 'Meal Prep', order: 27 },
      { id: 'weekend_strategy', title: 'Weekend Strategy', order: 28 },
      { id: 'faq', title: 'FAQ', order: 29 },
      { id: 'contact', title: 'Contact', order: 30 },
    ],
  },
  CLINICAL_ANTI_INFLAMMATORY: {
    classification: 'CLINICAL_ANTI_INFLAMMATORY',
    sections: [
      { id: 'cover', title: 'Cover', order: 1 },
      { id: 'roadmap', title: 'Roadmap', order: 2 },
      { id: 'checklist_macros', title: 'Checklist & Macros', order: 3 },
      { id: 'supplement_protocol_clinical', title: 'Supplement Protocol (Clinical)', order: 4 },
      { id: 'elimination_protocol', title: 'Elimination Protocol', order: 5 },
      { id: 'meal_builders_approved_breakfast', title: 'Meal Builders: Approved Foods - Breakfast', order: 6 },
      { id: 'meal_builders_approved_lunch', title: 'Meal Builders: Approved Foods - Lunch', order: 7 },
      { id: 'meal_builders_approved_dinner', title: 'Meal Builders: Approved Foods - Dinner', order: 8 },
      { id: 'meal_builders_approved_snack1', title: 'Meal Builders: Approved Foods - Snack 1', order: 9 },
      { id: 'meal_builders_approved_snack2', title: 'Meal Builders: Approved Foods - Snack 2', order: 10 },
      { id: 'meal_builders_approved_evening', title: 'Meal Builders: Approved Foods - Evening', order: 11 },
      { id: 'reintroduction_protocol', title: 'Reintroduction Protocol', order: 12 },
      { id: 'bonus_calories', title: 'Bonus Calories', order: 13 },
      { id: 'healthy_living', title: 'Healthy Living', order: 14 },
      { id: 'meal_prep', title: 'Meal Prep', order: 15 },
      { id: 'weekend_strategy', title: 'Weekend Strategy', order: 16 },
      { id: 'faq', title: 'FAQ', order: 17 },
      { id: 'contact', title: 'Contact', order: 18 },
    ],
  },
  RECOMP_ON_PROTOCOL: {
    classification: 'RECOMP_ON_PROTOCOL',
    sections: [
      { id: 'cover', title: 'Cover', order: 1 },
      { id: 'roadmap', title: 'Roadmap', order: 2 },
      { id: 'lean_mass_priority', title: 'Lean-Mass Priority', order: 3 },
      { id: 'checklist_macros', title: 'Checklist & Macros', order: 4 },
      { id: 'protein_architecture', title: 'Protein-First Meal Architecture', order: 5 },
      { id: 'supplement_protocol', title: 'Supplement Protocol', order: 6 },
      { id: 'meal_builders_breakfast', title: 'Meal Builders: Breakfast', order: 7 },
      { id: 'meal_builders_lunch', title: 'Meal Builders: Lunch', order: 8 },
      { id: 'meal_builders_dinner', title: 'Meal Builders: Dinner', order: 9 },
      { id: 'fortified_options', title: 'Fortified Options (Appetite-Aware)', order: 10 },
      { id: 'training_day_nutrition', title: 'Resistance-Training-Day Nutrition', order: 11 },
      { id: 'hydration_and_fiber', title: 'Hydration & Fiber', order: 12 },
      { id: 'healthy_living_tips', title: 'Healthy Living Tips', order: 13 },
      { id: 'meal_prep', title: 'Meal Prep', order: 14 },
      { id: 'faq', title: 'FAQ', order: 15 },
      { id: 'contact', title: 'Contact', order: 16 },
    ],
  },
};

export function getGuideManifest(classification: ClassificationType): GuideManifest {
  const manifest = GUIDE_MANIFESTS[classification];
  if (!manifest) {
    throw new Error(`Unknown guide classification: ${classification}`);
  }
  return manifest;
}

export function getAllManifests(): Record<ClassificationType, GuideManifest> {
  return GUIDE_MANIFESTS;
}
