import Link from 'next/link';
import { validateInvite } from '@/lib/modules/invites/service';
import { WelcomeAcceptForm } from './client';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Welcome | The Gym Dietitian',
};

export default async function WelcomePage({
  params,
}: {
  params: { token: string };
}) {
  const result = await validateInvite(params.token);

  if (result.status !== 'valid') {
    const message =
      result.status === 'expired'
        ? 'This invite link has expired. Reach out to Sandra and she’ll send a fresh one.'
        : result.status === 'used'
          ? 'This invite link has already been used. If that was you, sign in to pick up where you left off.'
          : 'This invite link isn’t valid. Double-check the link Sandra sent you.';

    return (
      <div className="min-h-screen bg-brand-cream py-16">
        <div className="container-max max-w-lg">
          <div className="rounded-2xl border border-brand-terracotta/40 bg-white p-8 shadow-sm">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.24em] text-brand-terracotta">
              Invite
            </p>
            <h1 className="mb-3 font-heading text-3xl font-bold text-brand-forest">
              We couldn&rsquo;t open this link
            </h1>
            <p className="mb-6 text-brand-forest/80">{message}</p>
            <Link
              href="/signin"
              className="inline-block rounded-lg bg-brand-forest px-6 py-3 font-medium text-white transition-colors hover:bg-brand-forest/90"
            >
              Go to sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <WelcomeAcceptForm
      token={params.token}
      fullName={result.invite.fullName}
      email={result.invite.email}
    />
  );
}
