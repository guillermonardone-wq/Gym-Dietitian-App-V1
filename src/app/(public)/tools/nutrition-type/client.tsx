'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { classifyClient } from '@/lib/modules/classification/engine';
import {
  SymptomRating,
  TrainingSplit,
  ClassificationType,
} from '@/lib/modules/classification/types';
import type { ClassificationInput, ClassificationResult } from '@/lib/modules/classification/types';

type NutritionTypeQuizProps = {
  authenticatedUserId: string | null;
};

type SavedQuizData = {
  type: 'nutrition-type-quiz';
  nutritionTypeQuiz: {
    currentQuestion: number;
    formData: Partial<ClassificationInput>;
    result: ClassificationResult | null;
  };
};

type LocalDraft = {
  currentQuestion: number;
  formData: Partial<ClassificationInput>;
  result: ClassificationResult | null;
  intakeId: string | null;
};

type IntakeResponse = {
  data?: {
    id: string;
    data?: unknown;
    classification?: ClassificationType | null;
  };
  error?: string;
};

const MAX_QUESTION_INDEX = 3;

function createInitialFormData(): Partial<ClassificationInput> {
  return {
    gi_symptoms: {
      bloating: SymptomRating.NEVER,
      gas: SymptomRating.NEVER,
      diarrhea: SymptomRating.NEVER,
      constipation: SymptomRating.NEVER,
      acid_reflux: SymptomRating.NEVER,
      nausea: SymptomRating.NEVER,
      cramping: SymptomRating.NEVER,
    },
    skin_symptoms: {
      acne: SymptomRating.NEVER,
      eczema: SymptomRating.NEVER,
      rosacea: SymptomRating.NEVER,
      rashes: SymptomRating.NEVER,
      dry_skin: SymptomRating.NEVER,
    },
    joint_muscle_symptoms: {
      unexplained_joint_pain: SymptomRating.NEVER,
      chronic_headaches: SymptomRating.NEVER,
    },
    has_autoimmune: false,
    autoimmune_condition: undefined,
    training_frequency: 3,
    training_split: TrainingSplit.UPPER_LOWER,
    training_years: 2,
    tracking_comfort: 3,
  };
}

function clampQuestionIndex(value: number): number {
  return Math.max(0, Math.min(MAX_QUESTION_INDEX, value));
}

function mergeWithInitialFormData(
  savedFormData?: Partial<ClassificationInput> | null
): Partial<ClassificationInput> {
  const defaults = createInitialFormData();

  if (!savedFormData) {
    return defaults;
  }

  return {
    ...defaults,
    ...savedFormData,
    gi_symptoms: {
      ...defaults.gi_symptoms!,
      ...(savedFormData.gi_symptoms || {}),
    },
    skin_symptoms: {
      ...defaults.skin_symptoms!,
      ...(savedFormData.skin_symptoms || {}),
    },
    joint_muscle_symptoms: {
      ...defaults.joint_muscle_symptoms!,
      ...(savedFormData.joint_muscle_symptoms || {}),
    },
  };
}

function parseSavedQuizData(rawData: unknown): Omit<LocalDraft, 'intakeId'> | null {
  if (!rawData || typeof rawData !== 'object') {
    return null;
  }

  const savedData = rawData as {
    type?: unknown;
    nutritionTypeQuiz?: {
      currentQuestion?: unknown;
      formData?: Partial<ClassificationInput>;
      result?: ClassificationResult | null;
    };
  };

  if (savedData.type !== 'nutrition-type-quiz' || !savedData.nutritionTypeQuiz) {
    return null;
  }

  const questionIndex =
    typeof savedData.nutritionTypeQuiz.currentQuestion === 'number'
      ? savedData.nutritionTypeQuiz.currentQuestion
      : 0;

  return {
    currentQuestion: clampQuestionIndex(questionIndex),
    formData: mergeWithInitialFormData(savedData.nutritionTypeQuiz.formData),
    result: savedData.nutritionTypeQuiz.result || null,
  };
}

function buildSavedQuizData(
  questionIndex: number,
  formData: Partial<ClassificationInput>,
  result: ClassificationResult | null
): SavedQuizData {
  return {
    type: 'nutrition-type-quiz',
    nutritionTypeQuiz: {
      currentQuestion: clampQuestionIndex(questionIndex),
      formData,
      result,
    },
  };
}

export default function NutritionTypeQuizContent({
  authenticatedUserId,
}: NutritionTypeQuizProps) {
  const router = useRouter();
  const storageKey = `tgd:nutrition-type-quiz:${authenticatedUserId || 'guest'}`;
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [formData, setFormData] = useState<Partial<ClassificationInput>>(
    createInitialFormData
  );
  const [intakeId, setIntakeId] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [isGeneratingGuide, setIsGeneratingGuide] = useState(false);
  const [guideError, setGuideError] = useState('');

  const questions = [
    {
      category: 'GI Health',
      items: [
        {
          label: 'Bloating',
          key: 'bloating' as const,
          path: 'gi_symptoms',
        },
        { label: 'Gas', key: 'gas' as const, path: 'gi_symptoms' },
        {
          label: 'Diarrhea',
          key: 'diarrhea' as const,
          path: 'gi_symptoms',
        },
        {
          label: 'Constipation',
          key: 'constipation' as const,
          path: 'gi_symptoms',
        },
        {
          label: 'Acid Reflux',
          key: 'acid_reflux' as const,
          path: 'gi_symptoms',
        },
        { label: 'Nausea', key: 'nausea' as const, path: 'gi_symptoms' },
        {
          label: 'Cramping',
          key: 'cramping' as const,
          path: 'gi_symptoms',
        },
      ],
    },
    {
      category: 'Skin Health',
      items: [
        { label: 'Acne', key: 'acne' as const, path: 'skin_symptoms' },
        { label: 'Eczema', key: 'eczema' as const, path: 'skin_symptoms' },
        { label: 'Rosacea', key: 'rosacea' as const, path: 'skin_symptoms' },
        { label: 'Rashes', key: 'rashes' as const, path: 'skin_symptoms' },
        {
          label: 'Dry Skin',
          key: 'dry_skin' as const,
          path: 'skin_symptoms',
        },
      ],
    },
    {
      category: 'Joint & Muscle Health',
      items: [
        {
          label: 'Unexplained Joint Pain',
          key: 'unexplained_joint_pain' as const,
          path: 'joint_muscle_symptoms',
        },
        {
          label: 'Chronic Headaches',
          key: 'chronic_headaches' as const,
          path: 'joint_muscle_symptoms',
        },
      ],
    },
    {
      category: 'Autoimmune & Training',
      items: null, // Special handling
    },
  ];

  const symptomRatingOptions = [
    { value: SymptomRating.NEVER, label: 'Never' },
    { value: SymptomRating.RARELY, label: 'Rarely' },
    { value: SymptomRating.SOMETIMES, label: 'Sometimes' },
    { value: SymptomRating.OFTEN, label: 'Often' },
    { value: SymptomRating.ALWAYS, label: 'Always' },
  ];

  const trainingFrequencyOptions = Array.from({ length: 8 }, (_, i) => ({
    value: String(i),
    label: `${i} days/week`,
  }));

  const trainingSplitOptions = [
    { value: TrainingSplit.FULL_BODY, label: 'Full Body' },
    { value: TrainingSplit.UPPER_LOWER, label: 'Upper/Lower' },
    { value: TrainingSplit.PUSH_PULL_LEGS, label: 'Push/Pull/Legs' },
    { value: TrainingSplit.BODY_PART_SPLIT, label: 'Body Part Split' },
    {
      value: TrainingSplit.LINEAR_PERIODIZATION,
      label: 'Linear Periodization',
    },
    { value: TrainingSplit.OTHER, label: 'Other' },
  ];

  const trainingYearsOptions = [
    { value: '0', label: 'Less than 1 year' },
    { value: '1', label: '1 year' },
    { value: '2', label: '2 years' },
    { value: '3', label: '3 years' },
    { value: '5', label: '5 years' },
    { value: '10', label: '10+ years' },
  ];

  const trackingComfortOptions = [
    { value: '1', label: '1 - Not comfortable tracking' },
    { value: '2', label: '2 - Prefer minimal tracking' },
    { value: '3', label: '3 - Moderate tracking okay' },
    { value: '4', label: '4 - Comfortable tracking' },
    { value: '5', label: '5 - Very comfortable tracking' },
  ];

  const handleSymptomChange = (
    category: string,
    key: string,
    value: string
  ) => {
    setFormData((prev) => ({
      ...prev,
      [category]: {
        ...(prev[category as keyof typeof prev] as any),
        [key]: value,
      },
    }));
  };

  const handleTrainingChange = (field: string, value: string | boolean) => {
    setFormData((prev) => ({
      ...prev,
      [field]: typeof value === 'boolean' ? value : Number(value),
    }));
  };

  function saveDraftLocally(draft: LocalDraft) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      // Ignore storage failures; server-side save still runs for authenticated users.
    }
  }

  function restoreLocalDraft(): LocalDraft | null {
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (!stored) {
        return null;
      }

      const parsed = JSON.parse(stored) as Partial<LocalDraft>;
      return {
        currentQuestion: clampQuestionIndex(
          typeof parsed.currentQuestion === 'number' ? parsed.currentQuestion : 0
        ),
        formData: mergeWithInitialFormData(parsed.formData),
        result: parsed.result || null,
        intakeId: typeof parsed.intakeId === 'string' ? parsed.intakeId : null,
      };
    } catch {
      return null;
    }
  }

  function applyDraft(draft: LocalDraft) {
    setCurrentQuestion(draft.currentQuestion);
    setFormData(mergeWithInitialFormData(draft.formData));
    setResult(draft.result);
    setIntakeId(draft.intakeId);
  }

  async function persistDraft(
    questionIndex: number,
    nextResult: ClassificationResult | null = result
  ) {
    const draft: LocalDraft = {
      currentQuestion: clampQuestionIndex(questionIndex),
      formData,
      result: nextResult,
      intakeId,
    };

    saveDraftLocally(draft);
    setSaveError('');

    if (!authenticatedUserId) {
      setSaveMessage('Progress saved in this browser.');
      return;
    }

    const requestBody = {
      data: buildSavedQuizData(questionIndex, formData, nextResult),
      classification: nextResult?.classification,
    };

    setIsSaving(true);

    try {
      const response = await fetch(`/api/clients/${authenticatedUserId}/intake`, {
        method: intakeId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify(
          intakeId
            ? {
                ...requestBody,
                intakeId,
              }
            : requestBody
        ),
      });

      const payload = (await response.json()) as IntakeResponse;

      if (!response.ok || !payload.data) {
        throw new Error(payload.error || 'Unable to save progress.');
      }

      setIntakeId(payload.data.id);
      saveDraftLocally({
        ...draft,
        intakeId: payload.data.id,
      });
      setSaveMessage('Progress saved to your account.');
    } catch (error) {
      setSaveError('Progress was saved in this browser, but account sync failed.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleNext() {
    const nextQuestion = Math.min(questions.length - 1, currentQuestion + 1);
    await persistDraft(nextQuestion);
    setCurrentQuestion(nextQuestion);
  }

  async function handleSubmit() {
    try {
      const input = formData as ClassificationInput;
      const classificationResult = classifyClient(input);
      await persistDraft(currentQuestion, classificationResult);
      setResult(classificationResult);

      if (authenticatedUserId) {
        await generateGuide(classificationResult);
      }
    } catch (error) {
      console.error('Classification error:', error);
      alert('Please answer all questions before submitting.');
    }
  }

  async function generateGuide(
    classificationResult: ClassificationResult | null = result
  ) {
    const safeClassificationResult =
      classificationResult &&
      typeof classificationResult === 'object' &&
      'classification' in classificationResult &&
      'reasoning' in classificationResult
        ? classificationResult
        : result;

    setGuideError('');
    setIsGeneratingGuide(true);

    try {
      const response = await fetch('/api/guides/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({
          intakeId: intakeId || undefined,
          draftData: buildSavedQuizData(
            currentQuestion,
            formData,
            safeClassificationResult
          ),
          classification: safeClassificationResult?.classification,
        }),
      });

      const payload = (await response.json()) as {
        data?: {
          guide?: {
            id: string;
          };
        };
        error?: string;
      };

      if (!response.ok || !payload.data?.guide?.id) {
        throw new Error(payload.error || 'Guide generation failed.');
      }

      router.push(`/guides/${payload.data.guide.id}`);
      router.refresh();
    } catch (error) {
      setGuideError(
        error instanceof Error
          ? error.message
          : 'Guide generation failed.'
      );
    } finally {
      setIsGeneratingGuide(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function restoreSavedProgress() {
      const localDraft = restoreLocalDraft();

      if (!authenticatedUserId) {
        if (localDraft && !cancelled) {
          applyDraft(localDraft);
          setSaveMessage('Restored your saved progress from this browser.');
        }

        if (!cancelled) {
          setIsRestoring(false);
        }
        return;
      }

      try {
        const response = await fetch(`/api/clients/${authenticatedUserId}/intake`, {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
        });

        if (response.status === 404) {
          if (localDraft && !cancelled) {
            applyDraft(localDraft);
            setSaveMessage('Restored your saved progress from this browser.');
          }

          if (!cancelled) {
            setIsRestoring(false);
          }
          return;
        }

        const payload = (await response.json()) as IntakeResponse;
        const restored = parseSavedQuizData(payload.data?.data);

        if (response.ok && payload.data && restored && !cancelled) {
          applyDraft({
            ...restored,
            intakeId: payload.data.id,
          });
          saveDraftLocally({
            ...restored,
            intakeId: payload.data.id,
          });
          setSaveMessage('Restored your saved progress from your account.');
        } else if (localDraft && !cancelled) {
          applyDraft(localDraft);
          setSaveMessage('Restored your saved progress from this browser.');
        }
      } catch {
        if (localDraft && !cancelled) {
          applyDraft(localDraft);
          setSaveMessage('Restored your saved progress from this browser.');
        }
      } finally {
        if (!cancelled) {
          setIsRestoring(false);
        }
      }
    }

    void restoreSavedProgress();

    return () => {
      cancelled = true;
    };
  }, [authenticatedUserId, storageKey]);

  const classificationExplanations = {
    [ClassificationType.STANDARD_BODY_RECOMP]: {
      title: 'Standard Body Recomposition',
      description:
        'Your profile suggests a balanced, straightforward nutrition approach focused on body composition changes. You don\'t have clinical triggers requiring specialized protocols, so standard macro-based nutrition with consistent training and progressive overload is your ideal path.',
      recommendations: [
        'Stable calorie deficit or surplus based on goals',
        'Consistent protein intake (1g per lb bodyweight)',
        'Flexible macro splitting with emphasis on whole foods',
        'Strategic meal timing around training',
        'Regular progress tracking and adjustments',
      ],
    },
    [ClassificationType.ADVANCED_CARB_CYCLING]: {
      title: 'Advanced Carb Cycling',
      description:
        'Your advanced training experience, split preference, and comfort with tracking qualify you for more sophisticated nutritional strategies. Carb cycling allows you to maintain high performance on heavy training days while supporting body composition goals on recovery days.',
      recommendations: [
        'Variable carb intake based on training intensity',
        'Higher carbs on heavy training days',
        'Lower carbs on rest or light training days',
        'Protein and fat remain consistent',
        'Detailed tracking to optimize the strategy',
      ],
    },
    [ClassificationType.CLINICAL_ANTI_INFLAMMATORY]: {
      title: 'Clinical Anti-Inflammatory Protocol',
      description:
        'Your symptoms suggest inflammatory responses that require targeted nutritional intervention. An anti-inflammatory protocol addresses root causes—food sensitivities, microbiome health, and nutrient gaps—rather than just managing calories. This approach requires more attention but delivers profound results.',
      recommendations: [
        'Anti-inflammatory food choices and elimination trials',
        'Personalized microbiome support',
        'Strategic supplementation for gut health',
        'Meal timing and composition to reduce symptoms',
        'Close tracking of symptom patterns vs. nutrition',
      ],
    },
    [ClassificationType.RECOMP_ON_PROTOCOL]: {
      title: 'Recomp On Protocol',
      description:
        'You are working alongside a GLP-1 medication under a prescriber\'s care. The priority is protecting and building lean mass while the medication manages appetite. Your plan is built protein-first, with denser, appetite-aware meals so you keep the muscle and strength you train for.',
      recommendations: [
        'Protein-first architecture at every meal',
        'A per-meal protein minimum to support muscle',
        'Fewer, denser meals plus fortified options when appetite is low',
        'Dedicated resistance-training-day nutrition',
        'A protective energy floor rather than an added deficit',
      ],
    },
  };

  if (result) {
    const explanation = classificationExplanations[result.classification];
    return (
      <>
        <div className="bg-light-bg py-12">
          <div className="container-max">
            <h1 className="text-4xl font-heading font-bold text-dark-text mb-2">
              Your Nutrition Type
            </h1>
          </div>
        </div>

        <div className="container-max py-12">
          <div className="max-w-3xl mx-auto">
            <Card className="border-2 border-primary-gold mb-8">
              <div className="text-primary-gold font-heading font-bold text-2xl mb-4">
                {explanation.title}
              </div>
              <p className="text-gray-600 mb-6 leading-relaxed">
                {explanation.description}
              </p>

              <h3 className="font-heading font-semibold text-dark-text mb-4">
                Your Personalized Recommendations
              </h3>
              <ul className="space-y-2 mb-6">
                {explanation.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex gap-3 text-gray-600">
                    <span className="text-primary-gold font-bold">✓</span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>

              <div className="p-4 bg-light-bg rounded-lg border-l-4 border-primary-gold">
                <p className="font-heading font-semibold text-dark-text mb-2">
                  Why This Classification?
                </p>
                <p className="text-sm text-gray-600">{result.reasoning}</p>
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Link href="/tools/macro-calculator">
                <Button size="lg" className="w-full">
                  Calculate Your Macros
                </Button>
              </Link>
              {authenticatedUserId ? (
                <Button
                  size="lg"
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    void generateGuide();
                  }}
                  disabled={isGeneratingGuide}
                >
                  {isGeneratingGuide
                    ? 'Generating Guide...'
                    : 'Open My Personalized Guide'}
                </Button>
              ) : (
                <Link href="/signin">
                  <Button size="lg" variant="secondary" className="w-full">
                    Sign In To Generate Guide
                  </Button>
                </Link>
              )}
            </div>

            {authenticatedUserId ? (
              <Card className="mt-6 border-2 border-primary-gold/20">
                <h3 className="font-heading font-semibold text-dark-text mb-3">
                  Guide Generation
                </h3>
                <p className="text-sm text-gray-600">
                  {isGeneratingGuide
                    ? 'Generating your guide through the Claude-backed intelligence layer. This can take up to a minute on the first run.'
                    : guideError ||
                      'Your guide is generated from this saved intake and stored in your account.'}
                </p>
              </Card>
            ) : null}

            <Card className="mt-6">
              <h3 className="font-heading font-semibold text-dark-text mb-3">
                Next Steps
              </h3>
              <p className="text-gray-600 mb-4">
                Your nutrition type tells you which approach will work best. A full personalized guide from Sandra includes:
              </p>
              <ul className="space-y-2 text-gray-600 text-sm">
                <li>• Your exact macros calculated from your body metrics</li>
                <li>• Meal timing and frequency recommendations</li>
                <li>• Food lists tailored to your classification</li>
                <li>
                  • Supplementation protocol (if needed for your type)
                </li>
                <li>• Tracking framework and adjustments</li>
                <li>• Ongoing support and protocol refinement</li>
              </ul>
            </Card>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="bg-light-bg py-12">
        <div className="container-max">
          <h1 className="text-4xl font-heading font-bold text-dark-text mb-2">
            Nutrition Type Quiz
          </h1>
          <p className="text-lg text-gray-600">
            A quick assessment to determine your ideal nutrition protocol
          </p>
        </div>
      </div>

      <div className="container-max py-12">
        <div className="max-w-3xl mx-auto">
          {isRestoring ? (
            <div className="mb-6 rounded-lg border border-primary-gold/20 bg-white px-4 py-3 text-sm text-gray-600">
              Restoring saved progress...
            </div>
          ) : null}

          {/* Progress Bar */}
          <div className="mb-8">
            <div className="flex justify-between mb-2">
              <p className="text-sm font-medium text-dark-text">
                Question {currentQuestion + 1} of {questions.length}
              </p>
              <p className="text-sm text-gray-500">
                {Math.round(((currentQuestion + 1) / questions.length) * 100)}%
              </p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-primary-gold h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${((currentQuestion + 1) / questions.length) * 100}%`,
                }}
              ></div>
            </div>
          </div>

          {/* Current Question */}
          <Card className="mb-8">
            <h2 className="font-heading font-bold text-dark-text text-2xl mb-8">
              {questions[currentQuestion].category}
            </h2>

            {questions[currentQuestion].items ? (
              <div className="space-y-6">
                {questions[currentQuestion].items.map((item) => (
                  <div key={item.key}>
                    <label className="block font-medium text-dark-text mb-2">
                      {item.label}
                    </label>
                    <Select
                      options={symptomRatingOptions}
                      value={
                        (formData as any)[item.path][item.key] ||
                        SymptomRating.NEVER
                      }
                      onChange={(e) =>
                        handleSymptomChange(item.path, item.key, e.target.value)
                      }
                    />
                  </div>
                ))}
              </div>
            ) : currentQuestion === 3 ? (
              <div className="space-y-6">
                <div>
                  <label className="block font-medium text-dark-text mb-2">
                    Do you have an autoimmune condition?
                  </label>
                  <select
                    className="input-field"
                    value={formData.has_autoimmune ? 'yes' : 'no'}
                    onChange={(e) =>
                      handleTrainingChange(
                        'has_autoimmune',
                        e.target.value === 'yes'
                      )
                    }
                  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </select>
                </div>

                {formData.has_autoimmune && (
                  <div>
                    <label className="block font-medium text-dark-text mb-2">
                      If yes, which condition?
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="e.g., Celiac, Hashimoto's, Crohn's"
                      value={formData.autoimmune_condition || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          autoimmune_condition: e.target.value,
                        }))
                      }
                    />
                  </div>
                )}

                <div>
                  <label className="block font-medium text-dark-text mb-2">
                    Training frequency (days per week)
                  </label>
                  <Select
                    options={trainingFrequencyOptions}
                    value={String(formData.training_frequency || 0)}
                    onChange={(e) =>
                      handleTrainingChange('training_frequency', e.target.value)
                    }
                  />
                </div>

                <div>
                  <label className="block font-medium text-dark-text mb-2">
                    Primary training split
                  </label>
                  <Select
                    options={trainingSplitOptions}
                    value={formData.training_split || TrainingSplit.UPPER_LOWER}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        training_split: e.target.value as TrainingSplit,
                      }))
                    }
                  />
                </div>

                <div>
                  <label className="block font-medium text-dark-text mb-2">
                    Years of consistent training
                  </label>
                  <Select
                    options={trainingYearsOptions}
                    value={String(formData.training_years || 0)}
                    onChange={(e) =>
                      handleTrainingChange('training_years', e.target.value)
                    }
                  />
                </div>

                <div>
                  <label className="block font-medium text-dark-text mb-2">
                    Comfort level tracking macros
                  </label>
                  <Select
                    options={trackingComfortOptions}
                    value={String(formData.tracking_comfort || 3)}
                    onChange={(e) =>
                      handleTrainingChange('tracking_comfort', e.target.value)
                    }
                  />
                </div>
              </div>
            ) : null}
          </Card>

          {/* Navigation */}
          <div className="space-y-3">
            <div
              className={`text-sm ${
                saveError ? 'text-red-600' : 'text-gray-600'
              }`}
            >
              {isSaving
                ? 'Saving your progress...'
                : saveError ||
                  saveMessage ||
                  (authenticatedUserId
                    ? 'Progress saves to your account each time you click Next.'
                    : 'Progress saves in this browser each time you click Next.')}
            </div>

            <div className="flex gap-4">
              <Button
                variant="outline"
                onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
                className="flex-1"
                disabled={currentQuestion === 0 || isSaving || isRestoring}
              >
                Back
              </Button>

              {currentQuestion === questions.length - 1 ? (
                <Button
                  onClick={handleSubmit}
                  className="flex-1"
                  disabled={isSaving || isRestoring}
                >
                  {isSaving ? 'Saving...' : 'Get My Classification'}
                </Button>
              ) : (
                <Button
                  onClick={handleNext}
                  className="flex-1"
                  disabled={isSaving || isRestoring}
                >
                  {isSaving ? 'Saving...' : 'Next'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
