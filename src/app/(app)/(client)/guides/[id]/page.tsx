import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import type { SessionPayload } from '@/lib/modules/auth/types';

export const metadata = {
  title: 'My Guide',
};

export default async function GuidePage({
  params,
}: {
  params: { id: string };
}) {
  const accessToken = cookies().get('accessToken')?.value;
  const session = accessToken
    ? (verifyToken(accessToken) as SessionPayload | null)
    : null;

  if (!session?.userId) {
    redirect('/signin');
  }

  const guide = await prisma.guide.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      user_id: true,
      status: true,
      classification: true,
      content: true,
      macros: true,
      model_version: true,
      generation_duration_ms: true,
      total_tokens: true,
      created_at: true,
      updated_at: true,
    },
  });

  if (!guide || guide.user_id !== session.userId) {
    notFound();
  }

  const macros = guide.macros as {
    dailyCalories?: number;
    proteinG?: number;
    carbsG?: number;
    fatG?: number;
  };

  return (
    <div className="space-y-8">
      <div className="page-header">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary-gold mb-2">
          Personalized Guide
        </p>
        <h1 className="page-title">Your Nutrition Guide</h1>
        <p className="page-subtitle">
          Generated for your current intake and classification.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-6">
          <div className="card">
            <h2 className="text-lg font-bold text-dark-text mb-4">Snapshot</h2>
            <div className="space-y-3 text-sm text-gray-600">
              <p>
                <span className="font-semibold text-dark-text">Status:</span>{' '}
                {guide.status}
              </p>
              <p>
                <span className="font-semibold text-dark-text">
                  Classification:
                </span>{' '}
                {guide.classification}
              </p>
              <p>
                <span className="font-semibold text-dark-text">Model:</span>{' '}
                {guide.model_version || 'Not recorded'}
              </p>
              <p>
                <span className="font-semibold text-dark-text">Generated:</span>{' '}
                {guide.created_at.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="card">
            <h2 className="text-lg font-bold text-dark-text mb-4">Starter Macros</h2>
            <div className="space-y-3 text-sm text-gray-600">
              <p>
                <span className="font-semibold text-dark-text">Calories:</span>{' '}
                {macros.dailyCalories ?? 'N/A'}
              </p>
              <p>
                <span className="font-semibold text-dark-text">Protein:</span>{' '}
                {macros.proteinG ?? 'N/A'}g
              </p>
              <p>
                <span className="font-semibold text-dark-text">Carbs:</span>{' '}
                {macros.carbsG ?? 'N/A'}g
              </p>
              <p>
                <span className="font-semibold text-dark-text">Fat:</span>{' '}
                {macros.fatG ?? 'N/A'}g
              </p>
            </div>
            <p className="mt-4 text-xs text-gray-500">
              These are baseline targets generated from your current quiz intake.
            </p>
          </div>
        </aside>

        <article className="card">
          <div className="mb-6 border-b border-gray-200 pb-4">
            <h2 className="text-2xl font-bold text-dark-text">Guide Content</h2>
            <p className="mt-2 text-sm text-gray-600">
              This guide was generated through the Claude-backed intelligence
              layer and saved to your account.
            </p>
          </div>

          <div className="whitespace-pre-wrap text-sm leading-7 text-gray-700">
            {guide.content}
          </div>
        </article>
      </div>
    </div>
  );
}
