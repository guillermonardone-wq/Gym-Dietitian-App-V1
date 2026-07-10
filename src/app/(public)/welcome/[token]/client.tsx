'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState, useTransition } from 'react';

export function WelcomeAcceptForm({
  token,
  fullName,
  email,
}: {
  token: string;
  fullName: string;
  email: string;
}) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const firstName = fullName.split(' ')[0] || 'there';

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Choose a password of at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Those passwords don’t match.');
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch('/api/welcome/accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ token, password }),
        });
        const payload = await response.json();
        if (!response.ok) {
          setError(payload?.error || 'We couldn’t set up your account. Try again.');
          return;
        }
        router.replace(payload?.data?.redirectTo || '/intake');
        router.refresh();
      } catch {
        setError('We couldn’t reach the service. Please try again.');
      }
    });
  }

  return (
    <div className="min-h-screen bg-brand-cream py-16">
      <div className="container-max max-w-lg">
        <div className="rounded-2xl border border-brand-forest/15 bg-white p-8 shadow-sm">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.24em] text-brand-terracotta">
            Welcome
          </p>
          <h1 className="mb-2 font-heading text-3xl font-bold text-brand-forest">
            Let&rsquo;s set you up, {firstName}
          </h1>
          <p className="mb-6 text-brand-forest/80">
            Create a password and you&rsquo;ll head straight into your intake.
            This is where Sandra builds your plan from — the more you share, the
            more it&rsquo;s built around you.
          </p>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="mb-1 block text-sm font-medium text-brand-forest">
                Email
              </label>
              <input
                type="email"
                value={email}
                readOnly
                className="w-full rounded-lg border border-brand-forest/20 bg-brand-cream/60 px-4 py-3 text-brand-forest/70"
              />
            </div>
            <div>
              <label
                htmlFor="welcome-password"
                className="mb-1 block text-sm font-medium text-brand-forest"
              >
                Create a password
              </label>
              <input
                id="welcome-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-brand-forest/20 px-4 py-3 text-brand-forest focus:border-brand-forest focus:outline-none"
                required
                minLength={8}
              />
            </div>
            <div>
              <label
                htmlFor="welcome-confirm"
                className="mb-1 block text-sm font-medium text-brand-forest"
              >
                Confirm password
              </label>
              <input
                id="welcome-confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full rounded-lg border border-brand-forest/20 px-4 py-3 text-brand-forest focus:border-brand-forest focus:outline-none"
                required
                minLength={8}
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

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-lg bg-brand-forest px-6 py-3 font-medium text-white transition-colors hover:bg-brand-forest/90 disabled:opacity-60"
            >
              {isPending ? 'Setting up…' : 'Start my intake'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
