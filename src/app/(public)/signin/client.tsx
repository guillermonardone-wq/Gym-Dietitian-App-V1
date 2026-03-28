'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState, useTransition } from 'react';

type SignInState = {
  email: string;
  password: string;
};

const initialState: SignInState = {
  email: '',
  password: '',
};

export default function SignInClient() {
  const router = useRouter();
  const [formData, setFormData] = useState<SignInState>(initialState);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  function updateField<K extends keyof SignInState>(
    field: K,
    value: SignInState[K]
  ) {
    setFormData((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    startTransition(async () => {
      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'same-origin',
          body: JSON.stringify({
            email: formData.email.trim(),
            password: formData.password,
          }),
        });

        const payload = await response.json();

        if (!response.ok) {
          const message =
            payload?.details?.fieldErrors?.email?.[0] ||
            payload?.details?.fieldErrors?.password?.[0] ||
            payload?.details?.formErrors?.[0] ||
            payload?.error ||
            'Unable to sign in.';

          setError(message);
          return;
        }

        if (payload?.requiresMFA) {
          setError('Multi-factor authentication is not wired into the UI yet.');
          return;
        }

        router.replace('/dashboard');
        router.refresh();
      } catch {
        setError('We could not reach the sign-in service. Please try again.');
      }
    });
  }

  return (
    <div className="min-h-screen bg-light-bg py-16">
      <div className="container-max max-w-lg">
        <div className="card mb-6 border-2 border-primary-gold bg-white">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary-gold mb-3">
            New Client
          </p>
          <h1 className="text-3xl font-heading font-bold text-dark-text mb-3">
            Create your account first
          </h1>
          <p className="text-gray-600 mb-6">
            Most clients start here so they can save their intake, access tools,
            and move into their personalized nutrition workflow.
          </p>

          <Link href="/signup" className="btn-primary block w-full text-center">
            Create Account
          </Link>

          <p className="text-sm text-gray-500 mt-4">
            Already have login details? Sign in below.
          </p>
        </div>

        <div className="card">
          <h2 className="text-2xl font-bold mb-2 text-center text-dark-text">
            Returning Client Sign In
          </h2>
          <p className="text-center text-gray-600 mb-6">
            Use your existing account to continue where you left off.
          </p>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="label" htmlFor="signin-email">
                Email
              </label>
              <input
                id="signin-email"
                type="email"
                autoComplete="email"
                className="input-field"
                value={formData.email}
                onChange={(event) => updateField('email', event.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="label" htmlFor="signin-password">
                Password
              </label>
              <input
                id="signin-password"
                type="password"
                autoComplete="current-password"
                className="input-field"
                value={formData.password}
                onChange={(event) => updateField('password', event.target.value)}
                required
              />
            </div>

            {error ? (
              <div
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                role="alert"
              >
                {error}
              </div>
            ) : null}

            <button type="submit" className="btn-secondary w-full" disabled={isPending}>
              {isPending ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-600">
            Need a new account?{' '}
            <Link href="/signup" className="font-semibold text-primary-gold">
              Create one here
            </Link>
            .
          </div>
        </div>
      </div>
    </div>
  );
}
