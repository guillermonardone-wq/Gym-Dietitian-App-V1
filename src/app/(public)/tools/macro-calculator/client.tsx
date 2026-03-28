'use client';

import { useEffect, useState } from 'react';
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
import type { MacroInput, MacroResult } from '@/lib/modules/macros/types';

type MacroCalculatorContentProps = {
  authenticatedUserId: string | null;
};

type MacroFormState = {
  biological_sex: BiologicalSex;
  weight_lbs: number;
  height_feet: number;
  height_inches: number;
  age: number;
  activity_level: ActivityLevel;
  primary_goal: PrimaryGoal;
  goal_weight_lbs: string;
};

type SavedMacroCalculation = {
  id: string;
  version: number;
  createdAt: string;
  calculatedAt: string;
  formData: MacroInput;
  result: MacroResult;
};

type MacroCalculationResponse = {
  data?: {
    calculations?: SavedMacroCalculation[];
    savedCalculation?: SavedMacroCalculation;
  };
  error?: string;
};

const initialFormData: MacroFormState = {
  biological_sex: BiologicalSex.FEMALE,
  weight_lbs: 150,
  height_feet: 5,
  height_inches: 6,
  age: 28,
  activity_level: ActivityLevel.VERY_ACTIVE,
  primary_goal: PrimaryGoal.BODY_RECOMP,
  goal_weight_lbs: '',
};

function buildMacroInput(formData: MacroFormState): MacroInput {
  return {
    biological_sex: formData.biological_sex,
    weight_lbs: formData.weight_lbs,
    height_feet: formData.height_feet,
    height_inches: formData.height_inches,
    age: formData.age,
    activity_level: formData.activity_level,
    primary_goal: formData.primary_goal,
    ...(formData.goal_weight_lbs
      ? { goal_weight_lbs: Number(formData.goal_weight_lbs) }
      : {}),
  };
}

function buildMacroFormState(input: MacroInput): MacroFormState {
  return {
    biological_sex: input.biological_sex,
    weight_lbs: input.weight_lbs,
    height_feet: input.height_feet,
    height_inches: input.height_inches,
    age: input.age,
    activity_level: input.activity_level,
    primary_goal: input.primary_goal,
    goal_weight_lbs: input.goal_weight_lbs ? String(input.goal_weight_lbs) : '',
  };
}

function formatSavedDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Saved recently';
  }

  return date.toLocaleString();
}

export default function MacroCalculatorContent({
  authenticatedUserId,
}: MacroCalculatorContentProps) {
  const [formData, setFormData] = useState<MacroFormState>(initialFormData);
  const [result, setResult] = useState<MacroResult | null>(null);
  const [email, setEmail] = useState('');
  const [showEmailCapture, setShowEmailCapture] = useState(false);
  const [savedCalculations, setSavedCalculations] = useState<
    SavedMacroCalculation[]
  >([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(
    Boolean(authenticatedUserId)
  );
  const [isSavingCalculation, setIsSavingCalculation] = useState(false);
  const [accountStatusMessage, setAccountStatusMessage] = useState('');
  const [accountError, setAccountError] = useState('');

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

  const getActivityLabel = (value: ActivityLevel) =>
    activityOptions.find((option) => option.value === value)?.label || value;
  const getGoalLabel = (value: PrimaryGoal) =>
    goalOptions.find((option) => option.value === value)?.label || value;

  useEffect(() => {
    let cancelled = false;

    async function restoreSavedCalculations() {
      if (!authenticatedUserId) {
        setIsLoadingHistory(false);
        return;
      }

      setIsLoadingHistory(true);
      setAccountError('');

      try {
        const response = await fetch(
          `/api/clients/${authenticatedUserId}/macro-calculator`,
          {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
          }
        );

        const payload = (await response.json()) as MacroCalculationResponse;

        if (!response.ok) {
          throw new Error(payload.error || 'Unable to load saved macros.');
        }

        const calculations = payload.data?.calculations || [];

        if (cancelled) {
          return;
        }

        setSavedCalculations(calculations);

        if (calculations[0]) {
          setFormData(buildMacroFormState(calculations[0].formData));
          setResult(calculations[0].result);
          setShowEmailCapture(true);
          setAccountStatusMessage('Restored your latest saved macro check-in.');
        } else {
          setAccountStatusMessage(
            'Signed-in calculations save automatically to your account.'
          );
        }
      } catch (error) {
        if (!cancelled) {
          setAccountError('Unable to load your saved macro history right now.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingHistory(false);
        }
      }
    }

    void restoreSavedCalculations();

    return () => {
      cancelled = true;
    };
  }, [authenticatedUserId]);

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

  async function saveCalculation(input: MacroInput, macroResult: MacroResult) {
    if (!authenticatedUserId) {
      return;
    }

    setIsSavingCalculation(true);
    setAccountError('');

    try {
      const response = await fetch(
        `/api/clients/${authenticatedUserId}/macro-calculator`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'same-origin',
          cache: 'no-store',
          body: JSON.stringify({
            formData: input,
            result: macroResult,
          }),
        }
      );

      const payload = (await response.json()) as MacroCalculationResponse;
      const savedCalculation = payload.data?.savedCalculation;

      if (!response.ok || !savedCalculation) {
        throw new Error(payload.error || 'Unable to save macro calculation.');
      }

      setSavedCalculations((prev) =>
        [savedCalculation, ...prev.filter((item) => item.id !== savedCalculation.id)].slice(
          0,
          8
        )
      );
      setAccountStatusMessage(
        `Saved to your account on ${formatSavedDate(savedCalculation.calculatedAt)}.`
      );
    } catch (error) {
      setAccountError(
        'Your macros were calculated, but saving them to your account failed.'
      );
    } finally {
      setIsSavingCalculation(false);
    }
  }

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const input = buildMacroInput(formData);
      const macroResult = calcMacros(input);

      setResult(macroResult);
      setShowEmailCapture(true);

      if (authenticatedUserId) {
        await saveCalculation(input, macroResult);
      }
    } catch (error) {
      console.error('Calculation error:', error);
      alert('Please check your inputs and try again.');
    }
  };

  const accountBannerMessage = authenticatedUserId
    ? isLoadingHistory
      ? 'Loading your saved macro history...'
      : isSavingCalculation
        ? 'Saving this calculation to your account...'
        : accountError || accountStatusMessage
    : '';

  return (
    <>
      <div className="bg-light-bg py-12">
        <div className="container-max">
          <h1 className="text-4xl font-heading font-bold text-dark-text mb-2">
            Macro Calculator
          </h1>
          <p className="text-lg text-gray-600">
            Calculate your personalized macronutrient targets using Sandra's
            methodology (Mifflin-St Jeor with evidence-based adjustments)
          </p>
        </div>
      </div>

      <div className="container-max py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1">
            <Card className="sticky top-24">
              <h2 className="font-heading font-semibold text-dark-text mb-6 text-lg">
                Your Details
              </h2>

              {authenticatedUserId ? (
                <div
                  className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
                    accountError
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-primary-gold/20 bg-light-bg text-gray-600'
                  }`}
                >
                  {accountBannerMessage ||
                    'Signed-in calculations save automatically to your account.'}
                </div>
              ) : null}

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

                <Button type="submit" className="w-full" disabled={isSavingCalculation}>
                  {isSavingCalculation ? 'Saving Calculation...' : 'Calculate Macros'}
                </Button>
              </form>
            </Card>
          </div>

          <div className="lg:col-span-2">
            {result ? (
              <>
                <Card className="mb-6">
                  <h2 className="font-heading font-semibold text-dark-text mb-6 text-xl">
                    Your Results
                  </h2>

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
                      <p className="text-sm text-gray-600 mb-1">Validation</p>
                      <p
                        className={`text-lg font-heading font-bold ${
                          result.check_passes ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {result.check_passes ? '✓ Pass' : '✗ Fail'}
                      </p>
                      <p className="text-xs text-gray-500">
                        ({result.check_calories} cal)
                      </p>
                    </div>
                  </div>

                  <h3 className="font-heading font-semibold text-dark-text mb-4 text-lg">
                    Daily Macronutrient Targets
                  </h3>

                  <div className="space-y-4 mb-6">
                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="font-medium text-dark-text">Protein</span>
                        <span className="font-heading font-bold text-primary-gold">
                          {result.protein_grams}g
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-primary-gold h-2 rounded-full"
                          style={{
                            width: `${
                              ((result.protein_grams * 4) / result.target_calories) * 100
                            }%`,
                          }}
                        ></div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {(
                          ((result.protein_grams * 4) / result.target_calories) *
                          100
                        ).toFixed(1)}
                        % of calories
                      </p>
                    </div>

                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="font-medium text-dark-text">Fat</span>
                        <span className="font-heading font-bold text-primary-gold">
                          {result.fat_grams}g
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-secondary-gold h-2 rounded-full"
                          style={{
                            width: `${
                              ((result.fat_grams * 9) / result.target_calories) * 100
                            }%`,
                          }}
                        ></div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {(
                          ((result.fat_grams * 9) / result.target_calories) *
                          100
                        ).toFixed(1)}
                        % of calories
                      </p>
                    </div>

                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="font-medium text-dark-text">Carbs</span>
                        <span className="font-heading font-bold text-primary-gold">
                          {result.carb_grams}g
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-dark-text h-2 rounded-full"
                          style={{
                            width: `${
                              ((result.carb_grams * 4) / result.target_calories) * 100
                            }%`,
                          }}
                        ></div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {(
                          ((result.carb_grams * 4) / result.target_calories) *
                          100
                        ).toFixed(1)}
                        % of calories
                      </p>
                    </div>
                  </div>
                </Card>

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
                        Fixed daily target supports muscle preservation and
                        satiety. Adjusted for people under 130 lbs (0.95g/lb)
                        and over 200 lbs (uses goal weight).
                      </p>
                    </div>
                    <div>
                      <p className="font-medium text-dark-text mb-1">
                        Fat: 27.5% of calories (25-30% range)
                      </p>
                      <p>
                        Fixed floor supports hormone production, nutrient
                        absorption, and performance without excessive
                        restriction.
                      </p>
                    </div>
                    <div>
                      <p className="font-medium text-dark-text mb-1">
                        Carbs: Flexible remainder
                      </p>
                      <p>
                        Carbs fill the remaining calories after protein and fat.
                        This macro is most adjustable based on training,
                        appetite, and body composition goals.
                      </p>
                    </div>
                  </div>
                </Card>

                {authenticatedUserId ? (
                  <Card className="mb-6">
                    <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between mb-4">
                      <div>
                        <h3 className="font-heading font-semibold text-dark-text text-lg">
                          Saved Macro History
                        </h3>
                        <p className="text-sm text-gray-600">
                          Each logged-in calculation is saved so you can track
                          changes over time.
                        </p>
                      </div>
                      <p className="text-xs uppercase tracking-[0.2em] text-primary-gold">
                        {savedCalculations.length} saved
                      </p>
                    </div>

                    {isLoadingHistory ? (
                      <p className="text-sm text-gray-600">
                        Loading your saved calculations...
                      </p>
                    ) : savedCalculations.length ? (
                      <div className="space-y-4">
                        {savedCalculations.map((calculation, index) => (
                          <div
                            key={calculation.id}
                            className={`rounded-lg border p-4 ${
                              index === 0
                                ? 'border-primary-gold bg-light-bg'
                                : 'border-gray-200 bg-white'
                            }`}
                          >
                            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between mb-4">
                              <div>
                                <p className="font-heading font-semibold text-dark-text">
                                  {index === 0
                                    ? 'Latest saved calculation'
                                    : `Saved check-in ${savedCalculations.length - index}`}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {formatSavedDate(calculation.calculatedAt)}
                                </p>
                              </div>
                              <p className="text-xs uppercase tracking-[0.2em] text-primary-gold">
                                Version {calculation.version}
                              </p>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                              <div className="rounded-lg bg-white px-3 py-3">
                                <p className="text-xs text-gray-500 mb-1">
                                  Calories
                                </p>
                                <p className="font-heading font-bold text-dark-text">
                                  {calculation.result.target_calories}
                                </p>
                              </div>
                              <div className="rounded-lg bg-white px-3 py-3">
                                <p className="text-xs text-gray-500 mb-1">
                                  Protein
                                </p>
                                <p className="font-heading font-bold text-dark-text">
                                  {calculation.result.protein_grams}g
                                </p>
                              </div>
                              <div className="rounded-lg bg-white px-3 py-3">
                                <p className="text-xs text-gray-500 mb-1">
                                  Carbs
                                </p>
                                <p className="font-heading font-bold text-dark-text">
                                  {calculation.result.carb_grams}g
                                </p>
                              </div>
                              <div className="rounded-lg bg-white px-3 py-3">
                                <p className="text-xs text-gray-500 mb-1">
                                  Fat
                                </p>
                                <p className="font-heading font-bold text-dark-text">
                                  {calculation.result.fat_grams}g
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-gray-500">
                              <p>
                                Weight: {calculation.formData.weight_lbs} lbs at{' '}
                                {calculation.formData.height_feet}'
                                {calculation.formData.height_inches}"
                              </p>
                              <p>
                                Activity: {getActivityLabel(calculation.formData.activity_level)}
                              </p>
                              <p>
                                Goal: {getGoalLabel(calculation.formData.primary_goal)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-600">
                        No saved macro check-ins yet. Your first logged-in
                        calculation will appear here.
                      </p>
                    )}
                  </Card>
                ) : null}

                {showEmailCapture ? (
                  <Card className="border-2 border-primary-gold bg-gradient-to-br from-light-bg to-white">
                    {authenticatedUserId ? (
                      <>
                        <h3 className="font-heading font-semibold text-dark-text mb-3">
                          Saved to Your Account
                        </h3>
                        <p className="text-gray-600 mb-4 text-sm">
                          This calculation is tied to your logged-in account and
                          added to the tracking history above so you can compare
                          future changes.
                        </p>
                        <p
                          className={`text-sm ${
                            accountError ? 'text-red-600' : 'text-gray-600'
                          }`}
                        >
                          {accountBannerMessage ||
                            'Your latest macro calculation is now visible in your saved history.'}
                        </p>
                      </>
                    ) : (
                      <>
                        <h3 className="font-heading font-semibold text-dark-text mb-3">
                          Want a Full Personalized Guide?
                        </h3>
                        <p className="text-gray-600 mb-4 text-sm">
                          These macros are a starting point. A full personalized
                          nutrition guide from Sandra includes meal timing,
                          macro cycling, supplementation, anti-inflammatory
                          protocols, and more, all built on your classification
                          and goals.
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
                          Coming soon: Personalized guide generation (email will
                          be stored securely)
                        </p>
                      </>
                    )}
                  </Card>
                ) : null}
              </>
            ) : (
              <Card className="text-center py-12">
                <p className="text-gray-600">
                  Enter your details and click "Calculate Macros" to see your
                  personalized targets.
                </p>
              </Card>
            )}
          </div>
        </div>
      </div>

      <div className="bg-light-bg py-8 mt-12">
        <div className="container-max">
          <p className="text-sm text-gray-600 text-center">
            <strong>Privacy:</strong>{' '}
            {authenticatedUserId
              ? 'Because you are signed in, your macro inputs and results are saved to your account so you can track them over time.'
              : 'If you are not signed in, your macro calculations stay in this browser session and are not saved to your account.'}
          </p>
        </div>
      </div>
    </>
  );
}
