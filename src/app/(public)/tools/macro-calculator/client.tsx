'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import {
  calcMacros,
  BiologicalSex,
  ActivityLevel,
  PrimaryGoal,
} from '@/lib/modules/macros/engine';
import type { MacroResult } from '@/lib/modules/macros/types';

export default function MacroCalculatorContent() {
  const [formData, setFormData] = useState({
    biological_sex: BiologicalSex.FEMALE,
    weight_lbs: 150,
    height_feet: 5,
    height_inches: 6,
    age: 28,
    activity_level: ActivityLevel.VERY_ACTIVE,
    primary_goal: PrimaryGoal.BODY_RECOMP,
    goal_weight_lbs: '',
  });

  const [result, setResult] = useState<MacroResult | null>(null);
  const [email, setEmail] = useState('');
  const [showEmailCapture, setShowEmailCapture] = useState(false);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]:
        name === 'goal_weight_lbs'
          ? value
          : ['weight_lbs', 'age'].includes(name)
            ? Number(value)
            : value,
    }));
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const input = {
        biological_sex: formData.biological_sex as BiologicalSex,
        weight_lbs: formData.weight_lbs,
        height_feet: formData.height_feet,
        height_inches: formData.height_inches,
        age: formData.age,
        activity_level: formData.activity_level as ActivityLevel,
        primary_goal: formData.primary_goal as PrimaryGoal,
        ...(formData.goal_weight_lbs
          ? { goal_weight_lbs: Number(formData.goal_weight_lbs) }
          : {}),
      };

      const macroResult = calcMacros(input);
      setResult(macroResult);
      setShowEmailCapture(true);
    } catch (error) {
      console.error('Calculation error:', error);
      alert('Please check your inputs and try again.');
    }
  };

  const bioSexOptions = [
    { value: BiologicalSex.FEMALE, label: 'Female' },
    { value: BiologicalSex.MALE, label: 'Male' },
  ];

  const activityOptions = [
    {
      value: ActivityLevel.SEDENTARY,
      label: 'Sedentary (little/no exercise)',
    },
    { value: ActivityLevel.LIGHTLY_ACTIVE, label: 'Lightly Active (1-3x/week)' },
    {
      value: ActivityLevel.MODERATELY_ACTIVE,
      label: 'Moderately Active (3-5x/week)',
    },
    {
      value: ActivityLevel.VERY_ACTIVE,
      label: 'Very Active (6-7x/week)',
    },
    {
      value: ActivityLevel.EXTREMELY_ACTIVE,
      label: 'Extremely Active (daily intense training)',
    },
  ];

  const goalOptions = [
    { value: PrimaryGoal.FAT_LOSS, label: 'Fat Loss' },
    { value: PrimaryGoal.BODY_RECOMP, label: 'Body Recomposition' },
    { value: PrimaryGoal.MAINTENANCE, label: 'Maintenance' },
    { value: PrimaryGoal.MUSCLE_GAIN, label: 'Muscle Gain' },
  ];

  const heightFeetOptions = Array.from({ length: 6 }, (_, i) => ({
    value: String(i + 3),
    label: `${i + 3}'`,
  }));

  const heightInchesOptions = Array.from({ length: 12 }, (_, i) => ({
    value: String(i),
    label: `${i}"`,
  }));

  return (
    <>
      <div className="bg-light-bg py-12">
        <div className="container-max">
          <h1 className="text-4xl font-heading font-bold text-dark-text mb-2">
            Macro Calculator
          </h1>
          <p className="text-lg text-gray-600">
            Calculate your personalized macronutrient targets using Sandra's methodology (Mifflin-St Jeor with evidence-based adjustments)
          </p>
        </div>
      </div>

      <div className="container-max py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form */}
          <div className="lg:col-span-1">
            <Card className="sticky top-24">
              <h2 className="font-heading font-semibold text-dark-text mb-6 text-lg">
                Your Details
              </h2>

              <form onSubmit={handleCalculate} className="space-y-4">
                <Select
                  label="Biological Sex"
                  name="biological_sex"
                  value={formData.biological_sex}
                  onChange={handleInputChange}
                  options={bioSexOptions}
                />

                <Input
                  label="Weight (lbs)"
                  type="number"
                  name="weight_lbs"
                  value={formData.weight_lbs}
                  onChange={handleInputChange}
                  min="80"
                  max="400"
                />

                <div>
                  <label className="label">Height</label>
                  <div className="flex gap-2">
                    <Select
                      name="height_feet"
                      value={String(formData.height_feet)}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          height_feet: Number(e.target.value),
                        }))
                      }
                      options={heightFeetOptions}
                    />
                    <Select
                      name="height_inches"
                      value={String(formData.height_inches)}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          height_inches: Number(e.target.value),
                        }))
                      }
                      options={heightInchesOptions}
                    />
                  </div>
                </div>

                <Input
                  label="Age"
                  type="number"
                  name="age"
                  value={formData.age}
                  onChange={handleInputChange}
                  min="18"
                  max="120"
                />

                <Select
                  label="Activity Level"
                  name="activity_level"
                  value={formData.activity_level}
                  onChange={handleInputChange}
                  options={activityOptions}
                />

                <Select
                  label="Primary Goal"
                  name="primary_goal"
                  value={formData.primary_goal}
                  onChange={handleInputChange}
                  options={goalOptions}
                />

                <Input
                  label="Goal Weight (optional, for people over 200 lbs)"
                  type="number"
                  name="goal_weight_lbs"
                  value={formData.goal_weight_lbs}
                  onChange={handleInputChange}
                  min="80"
                  max="400"
                />

                <Button type="submit" className="w-full">
                  Calculate Macros
                </Button>
              </form>
            </Card>
          </div>

          {/* Results */}
          <div className="lg:col-span-2">
            {result ? (
              <>
                <Card className="mb-6">
                  <h2 className="font-heading font-semibold text-dark-text mb-6 text-xl">
                    Your Results
                  </h2>

                  {/* Energy Metrics */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    <div className="p-4 bg-light-bg rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">BMR</p>
                      <p className="text-3xl font-heading font-bold text-dark-text">
                        {result.bmr}
                      </p>
                      <p className="text-xs text-gray-500">
                        Basal Metabolic Rate (calories at rest)
                      </p>
                    </div>

                    <div className="p-4 bg-light-bg rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Active TDEE</p>
                      <p className="text-3xl font-heading font-bold text-dark-text">
                        {result.active_tdee}
                      </p>
                      <p className="text-xs text-gray-500">
                        Total Daily Energy Expenditure
                      </p>
                    </div>

                    <div className="p-4 bg-light-bg rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">
                        Target Calories
                      </p>
                      <p className="text-3xl font-heading font-bold text-primary-gold">
                        {result.target_calories}
                      </p>
                      <p className="text-xs text-gray-500">
                        Your daily calorie target
                      </p>
                    </div>

                    <div className="p-4 bg-light-bg rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">
                        Validation
                      </p>
                      <p
                        className={`text-lg font-heading font-bold ${
                          result.check_passes
                            ? 'text-green-600'
                            : 'text-red-600'
                        }`}
                      >
                        {result.check_passes ? '✓ Pass' : '✗ Fail'}
                      </p>
                      <p className="text-xs text-gray-500">
                        ({result.check_calories} cal)
                      </p>
                    </div>
                  </div>

                  {/* Macros */}
                  <h3 className="font-heading font-semibold text-dark-text mb-4 text-lg">
                    Daily Macronutrient Targets
                  </h3>

                  <div className="space-y-4 mb-6">
                    {/* Protein */}
                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="font-medium text-dark-text">
                          Protein
                        </span>
                        <span className="font-heading font-bold text-primary-gold">
                          {result.protein_grams}g
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-primary-gold h-2 rounded-full"
                          style={{
                            width: `${(result.protein_grams * 4) / result.target_calories * 100}%`,
                          }}
                        ></div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {((result.protein_grams * 4) / result.target_calories * 100).toFixed(1)}% of calories
                      </p>
                    </div>

                    {/* Fat */}
                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="font-medium text-dark-text">
                          Fat
                        </span>
                        <span className="font-heading font-bold text-primary-gold">
                          {result.fat_grams}g
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-secondary-gold h-2 rounded-full"
                          style={{
                            width: `${(result.fat_grams * 9) / result.target_calories * 100}%`,
                          }}
                        ></div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {((result.fat_grams * 9) / result.target_calories * 100).toFixed(1)}% of calories
                      </p>
                    </div>

                    {/* Carbs */}
                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="font-medium text-dark-text">
                          Carbs
                        </span>
                        <span className="font-heading font-bold text-primary-gold">
                          {result.carb_grams}g
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-dark-text h-2 rounded-full"
                          style={{
                            width: `${(result.carb_grams * 4) / result.target_calories * 100}%`,
                          }}
                        ></div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {((result.carb_grams * 4) / result.target_calories * 100).toFixed(1)}% of calories
                      </p>
                    </div>
                  </div>
                </Card>

                {/* Methodology */}
                <Card className="mb-6">
                  <h3 className="font-heading font-semibold text-dark-text mb-4 text-lg">
                    Sandra's Methodology
                  </h3>
                  <div className="space-y-4 text-sm text-gray-600">
                    <div>
                      <p className="font-medium text-dark-text mb-1">
                        Protein: 1g per pound of bodyweight
                      </p>
                      <p>
                        Fixed daily target supports muscle preservation and satiety. Adjusted for people under 130 lbs (0.95g/lb) and over 200 lbs (uses goal weight).
                      </p>
                    </div>
                    <div>
                      <p className="font-medium text-dark-text mb-1">
                        Fat: 27.5% of calories (25-30% range)
                      </p>
                      <p>
                        Fixed floor supports hormone production, nutrient absorption, and performance without excessive restriction.
                      </p>
                    </div>
                    <div>
                      <p className="font-medium text-dark-text mb-1">
                        Carbs: Flexible remainder
                      </p>
                      <p>
                        Carbs fill the remaining calories after protein and fat. This macro is most adjustable based on training, appetite, and body composition goals.
                      </p>
                    </div>
                  </div>
                </Card>

                {/* Email Capture */}
                {showEmailCapture && (
                  <Card className="border-2 border-primary-gold bg-gradient-to-br from-light-bg to-white">
                    <h3 className="font-heading font-semibold text-dark-text mb-3">
                      Want a Full Personalized Guide?
                    </h3>
                    <p className="text-gray-600 mb-4 text-sm">
                      These macros are a starting point. A full personalized nutrition guide from Sandra includes meal timing, macro cycling, supplementation, anti-inflammatory protocols, and more—all built on your classification and goals.
                    </p>
                    <div className="flex gap-2">
                      <Input
                        type="email"
                        placeholder="Your email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="flex-1"
                      />
                      <Button disabled>Get Guide</Button>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Coming soon: Personalized guide generation (email will be stored securely)
                    </p>
                  </Card>
                )}
              </>
            ) : (
              <Card className="text-center py-12">
                <p className="text-gray-600">
                  Enter your details and click "Calculate Macros" to see your personalized targets.
                </p>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Privacy Note */}
      <div className="bg-light-bg py-8 mt-12">
        <div className="container-max">
          <p className="text-sm text-gray-600 text-center">
            <strong>Privacy:</strong> No personally identifiable health information is stored. Your calculations are performed entirely in your browser.
          </p>
        </div>
      </div>
    </>
  );
}
