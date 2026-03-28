'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState, useTransition } from 'react';

type FormState = {
  full_name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

const initialFormState: FormState = {
  full_name: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export default function SignUpClient() {
  const router = useRouter();
  const [formData, setFormData] = useState<FormState>(initialFormState);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isPending, startTransition] = useTransition();

  function updateField<K extends keyof FormState>(field: K, value: FormState[K]) {
    setFormData((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch('/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'same-origin',
          body: JSON.stringify({
            full_name: formData.full_name.trim(),
            email: formData.email.trim(),
            password: formData.password,
          }),
        });

        const payload = await response.json();

        if (!response.ok) {
          const message =
            payload?.details?.fieldErrors?.full_name?.[0] ||
            payload?.details?.fieldErrors?.email?.[0] ||
            payload?.details?.fieldErrors?.password?.[0] ||
            payload?.details?.formErrors?.[0] ||
            payload?.error ||
            'Unable to create your account.';

          setError(message);
          return;
        }

        setSuccess('Account created. Redirecting to your dashboard...');
        router.replace('/dashboard');
        router.refresh();
      } catch {
        setError('We could not reach the registration service. Please try again.');
      }
    });
  }

  return (
    <div className="min-h-screen bg-light-bg py-16">
      <div className="container-max max-w-md">
        <div className="card">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary-gold mb-3 text-center">
            New Client Setup
          </p>
          <h1 className="text-2xl font-bold mb-3 text-center text-dark-text">
            Create Account
          </h1>
          <p className="text-center text-gray-600 mb-6">
            Start with your client account so your intake and nutrition workflow
            can be tied to you securely.
          </p>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="label" htmlFor="signup-full-name">
                Full Name
              </label>
              <input
                id="signup-full-name"
                type="text"
                name="full_name"
                autoComplete="name"
                className="input-field"
                value={formData.full_name}
                onChange={(event) => updateField('full_name', event.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="label" htmlFor="signup-email">
                Email
              </label>
              <input
                id="signup-email"
                type="email"
                name="email"
                autoComplete="email"
                className="input-field"
                value={formData.email}
                onChange={(event) => updateField('email', event.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="label" htmlFor="signup-password">
                Password
              </label>
              <input
                id="signup-password"
                type="password"
                name="password"
                autoComplete="new-password"
                className="input-field"
                value={formData.password}
                onChange={(event) => updateField('password', event.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="label" htmlFor="signup-confirm-password">
                Confirm Password
              </label>
              <input
                id="signup-confirm-password"
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                className="input-field"
                value={formData.confirmPassword}
                onChange={(event) =>
                  updateField('confirmPassword', event.target.value)
                }
                required
              />
            </div>

            <p className="text-sm text-gray-500">
              Use at least 8 characters with uppercase, lowercase, a number,
              and a symbol. Passwords are stored as bcrypt hashes, never as raw
              text.
            </p>

            {error ? (
              <div
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                role="alert"
              >
                {error}
              </div>
            ) : null}

            {success ? (
              <div
                className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
                role="status"
              >
                {success}{' '}
                <Link href="/signin" className="font-semibold text-primary-gold">
                  Continue to sign in
                </Link>
                .
              </div>
            ) : null}

            <button
              type="submit"
              className="btn-primary w-full"
              disabled={isPending}
            >
              {isPending ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link href="/signin" className="font-semibold text-primary-gold">
              Sign in here
            </Link>
            .
          </div>
        </div>
      </div>
    </div>
  );
}
