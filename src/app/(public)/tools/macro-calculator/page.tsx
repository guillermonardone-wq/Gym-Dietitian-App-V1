import type { Metadata } from 'next';
import { JsonLd } from '@/components/schema/JsonLd';
import { webApplicationSchema } from '@/components/schema/schemas';
import MacroCalculatorContent from './client';

export const metadata: Metadata = {
  title: 'Macro Calculator',
  description: 'Calculate your personalized macronutrient targets using Sandra\'s evidence-based methodology.',
};

export default function MacroCalculatorPage() {
  return (
    <>
      <JsonLd schema={webApplicationSchema(
        'Macro Calculator',
        'Calculate personalized macronutrient targets based on your body metrics and goals'
      )} />
      <MacroCalculatorContent />
    </>
  );
}
