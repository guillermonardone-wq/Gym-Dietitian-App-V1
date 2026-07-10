'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  firstIncompleteSectionIndex,
  INTAKE_COMPLETION_COPY,
  INTAKE_SECTIONS,
  type IntakeField,
} from './sections';

type SectionValues = Record<string, unknown>;
type IntakeState = Record<string, SectionValues>;

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

function toListValue(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function fromListValue(value: unknown): string {
  return Array.isArray(value) ? value.join(', ') : '';
}

export function IntakeFlow({ clientId }: { clientId: string }) {
  const [intakeId, setIntakeId] = useState<string | null>(null);
  const [data, setData] = useState<IntakeState>({});
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(false);

  const total = INTAKE_SECTIONS.length;
  const section = INTAKE_SECTIONS[step];

  // Load or create the draft intake (resume where the client left off).
  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const res = await fetch(`/api/clients/${clientId}/intake`, {
          credentials: 'same-origin',
        });
        if (cancelled) return;
        if (res.ok) {
          const payload = await res.json();
          const record = payload.data;
          setIntakeId(record.id);
          setData((record.data as IntakeState) || {});
          // Resume at the first section with no saved values.
          setStep(firstIncompleteSectionIndex(record.data));
        } else if (res.status === 404) {
          const created = await fetch(`/api/clients/${clientId}/intake`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ data: {} }),
          });
          const payload = await created.json();
          if (!cancelled) setIntakeId(payload.data.id);
        } else {
          setError('We couldn’t load your intake. Please refresh.');
        }
      } catch {
        if (!cancelled) setError('We couldn’t load your intake. Please refresh.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  const sectionValues: SectionValues = useMemo(
    () => data[section?.key] || {},
    [data, section?.key]
  );

  const updateField = useCallback(
    (field: IntakeField, rawValue: unknown) => {
      setData((current) => ({
        ...current,
        [section.key]: { ...(current[section.key] || {}), [field.key]: rawValue },
      }));
    },
    [section?.key]
  );

  // Autosave the full accumulated data (the PATCH endpoint replaces `data`).
  const persist = useCallback(
    async (next: IntakeState): Promise<boolean> => {
      if (!intakeId) return false;
      setSaveStatus('saving');
      try {
        const res = await fetch(`/api/clients/${clientId}/intake`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ intakeId, data: next }),
        });
        if (!res.ok) {
          setSaveStatus('error');
          return false;
        }
        setSaveStatus('saved');
        return true;
      } catch {
        setSaveStatus('error');
        return false;
      }
    },
    [clientId, intakeId]
  );

  async function handleNext() {
    setError('');
    const ok = await persist(data);
    if (!ok) {
      setError('We couldn’t save that section. Check your connection and try again.');
      return;
    }
    if (step < total - 1) {
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      await handleSubmit();
    }
  }

  async function handleSubmit() {
    setError('');
    try {
      const res = await fetch(`/api/clients/${clientId}/intake/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        setError(payload?.error || 'We couldn’t submit your intake. Please try again.');
        return;
      }
      setCompleted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('We couldn’t submit your intake. Please try again.');
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center text-brand-forest/70">
        Loading your intake…
      </div>
    );
  }

  if (completed) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-brand-forest/15 bg-white p-8 text-center shadow-sm">
          <div className="mb-4 text-4xl">🌿</div>
          <h1 className="mb-3 font-heading text-3xl font-bold text-brand-forest">
            {INTAKE_COMPLETION_COPY.heading}
          </h1>
          <p className="mb-8 text-brand-forest/80">{INTAKE_COMPLETION_COPY.body}</p>
          <Link
            href="/dashboard"
            className="inline-block rounded-lg bg-brand-forest px-6 py-3 font-medium text-white transition-colors hover:bg-brand-forest/90"
          >
            {INTAKE_COMPLETION_COPY.cta}
          </Link>
        </div>
      </div>
    );
  }

  const progress = Math.round(((step + 1) / total) * 100);

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      {/* Progress */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between text-sm text-brand-forest/70">
          <span>
            Section {step + 1} of {total}
          </span>
          <span>
            {saveStatus === 'saving'
              ? 'Saving…'
              : saveStatus === 'saved'
                ? 'Saved'
                : saveStatus === 'error'
                  ? 'Not saved'
                  : ''}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-brand-forest/10">
          <div
            className="h-full rounded-full bg-brand-terracotta transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-brand-forest/15 bg-white p-6 shadow-sm">
        <h1 className="mb-2 font-heading text-2xl font-bold text-brand-forest">
          {section.title}
        </h1>
        <p className="mb-6 text-brand-forest/75">{section.intro}</p>

        <div className="space-y-5">
          {section.fields.map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              value={sectionValues[field.key]}
              onChange={(v) => updateField(field, v)}
            />
          ))}
        </div>

        {error ? (
          <div
            className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {error}
          </div>
        ) : null}

        <div className="mt-8 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setError('');
              setStep((s) => Math.max(0, s - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            disabled={step === 0}
            className="rounded-lg border border-brand-forest/25 px-5 py-3 font-medium text-brand-forest transition-colors hover:bg-brand-cream disabled:opacity-40"
          >
            Back
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="flex-1 rounded-lg bg-brand-forest px-6 py-3 font-medium text-white transition-colors hover:bg-brand-forest/90"
          >
            {step < total - 1 ? 'Save & continue' : 'Finish'}
          </button>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-brand-forest/50">
        Your answers save as you go. You can close this and pick up where you
        left off.
      </p>
    </div>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: IntakeField;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const baseInput =
    'w-full rounded-lg border border-brand-forest/20 px-4 py-3 text-brand-forest focus:border-brand-forest focus:outline-none';

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-brand-forest">
        {field.label}
      </label>
      {field.type === 'textarea' ? (
        <textarea
          className={baseInput}
          rows={3}
          value={(value as string) || ''}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : field.type === 'select' ? (
        <select
          className={baseInput}
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value || undefined)}
        >
          <option value="">Select…</option>
          {field.options?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : field.type === 'boolean' ? (
        <div className="flex gap-3">
          {[
            { v: true, l: 'Yes' },
            { v: false, l: 'No' },
          ].map(({ v, l }) => (
            <button
              key={l}
              type="button"
              onClick={() => onChange(v)}
              className={`flex-1 rounded-lg border px-4 py-3 font-medium transition-colors ${
                value === v
                  ? 'border-brand-forest bg-brand-forest text-white'
                  : 'border-brand-forest/25 text-brand-forest hover:bg-brand-cream'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      ) : field.type === 'list' ? (
        <input
          className={baseInput}
          value={fromListValue(value)}
          placeholder={field.placeholder}
          onChange={(e) => onChange(toListValue(e.target.value))}
        />
      ) : field.type === 'number' ? (
        <input
          type="number"
          inputMode="decimal"
          className={baseInput}
          value={value === undefined || value === null ? '' : (value as number)}
          placeholder={field.placeholder}
          onChange={(e) =>
            onChange(e.target.value === '' ? undefined : Number(e.target.value))
          }
        />
      ) : (
        <input
          type="text"
          className={baseInput}
          value={(value as string) || ''}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {field.help ? (
        <p className="mt-1 text-xs text-brand-forest/55">{field.help}</p>
      ) : null}
    </div>
  );
}
