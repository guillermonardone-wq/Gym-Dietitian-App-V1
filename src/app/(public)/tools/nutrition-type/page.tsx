import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { JsonLd } from '@/components/schema/JsonLd';
import { webApplicationSchema } from '@/components/schema/schemas';
import { verifyToken } from '@/lib/auth';
import type { SessionPayload } from '@/lib/modules/auth/types';
import NutritionTypeQuizContent from './client';

export const metadata: Metadata = {
  title: 'Nutrition Type Quiz',
  description:
    'Determine your ideal nutrition protocol type through a simple assessment of your health, training, and goals.',
};

export default function NutritionTypeQuizPage() {
  const accessToken = cookies().get('accessToken')?.value;
  const session = accessToken
    ? (verifyToken(accessToken) as SessionPayload | null)
    : null;

  return (
    <>
      <JsonLd schema={webApplicationSchema(
        'Nutrition Type Quiz',
        'Determine your nutrition protocol type based on your symptoms, training, and goals'
      )} />
      <NutritionTypeQuizContent authenticatedUserId={session?.userId || null} />
    </>
  );
}
