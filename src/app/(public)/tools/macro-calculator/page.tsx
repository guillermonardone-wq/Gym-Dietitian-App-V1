import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { JsonLd } from '@/components/schema/JsonLd';
import { webApplicationSchema } from '@/components/schema/schemas';
import { verifyToken } from '@/lib/auth';
import type { SessionPayload } from '@/lib/modules/auth/types';
import MacroCalculatorContent from './client';

export const metadata: Metadata = {
  title: 'Macro Calculator',
  description: 'Calculate your personalized macronutrient targets using Sandra\'s evidence-based methodology.',
};

export default function MacroCalculatorPage() {
  const accessToken = cookies().get('accessToken')?.value;
  const session = accessToken
    ? (verifyToken(accessToken) as SessionPayload | null)
    : null;

  return (
    <>
      <JsonLd schema={webApplicationSchema(
        'Macro Calculator',
        'Calculate personalized macronutrient targets based on your body metrics and goals'
      )} />
      <MacroCalculatorContent authenticatedUserId={session?.userId || null} />
    </>
  );
}
