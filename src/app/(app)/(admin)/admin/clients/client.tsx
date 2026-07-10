'use client';

import { FormEvent, useState, useTransition } from 'react';

type InviteResult = {
  clientName: string;
  url: string;
  expiresInDays: number;
};

export function CreateClientForm() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [invite, setInvite] = useState<InviteResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setInvite(null);
    setCopied(false);

    startTransition(async () => {
      try {
        const response = await fetch('/api/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            notes: notes.trim() || undefined,
          }),
        });
        const payload = await response.json();
        if (!response.ok) {
          setError(
            payload?.details?.fieldErrors?.email?.[0] ||
              payload?.error ||
              'Could not create the client.'
          );
          return;
        }
        setInvite({
          clientName: fullName.trim(),
          url: payload.data.invite.url,
          expiresInDays: payload.data.invite.expiresInDays,
        });
        setFullName('');
        setEmail('');
        setNotes('');
      } catch {
        setError('We could not reach the service. Please try again.');
      }
    });
  }

  async function copyLink() {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="card">
        <h3 className="mb-4 font-heading text-xl font-bold text-dark-text">
          New client
        </h3>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="label" htmlFor="client-name">
              Full name
            </label>
            <input
              id="client-name"
              className="input-field"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              minLength={2}
            />
          </div>
          <div className="form-group">
            <label className="label" htmlFor="client-email">
              Email
            </label>
            <input
              id="client-email"
              type="email"
              className="input-field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="label" htmlFor="client-notes">
              Notes (optional)
            </label>
            <textarea
              id="client-notes"
              className="input-field"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything to remember about this client"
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

          <button type="submit" className="btn-primary w-full" disabled={isPending}>
            {isPending ? 'Creating…' : 'Create client & generate invite'}
          </button>
        </form>
      </div>

      <div className="card">
        <h3 className="mb-4 font-heading text-xl font-bold text-dark-text">
          Invite link
        </h3>
        {invite ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Copy this link and send it to <strong>{invite.clientName}</strong>{' '}
              through your usual channel. It&rsquo;s single-use and expires in{' '}
              {invite.expiresInDays} days.
            </p>
            <div className="flex gap-2">
              <input
                readOnly
                value={invite.url}
                className="input-field flex-1 text-sm"
                onFocus={(e) => e.currentTarget.select()}
              />
              <button
                type="button"
                onClick={copyLink}
                className="btn-secondary whitespace-nowrap"
              >
                {copied ? 'Copied!' : 'Copy link'}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-500">
            Create a client and their invite link will appear here to copy.
          </p>
        )}
      </div>
    </div>
  );
}
