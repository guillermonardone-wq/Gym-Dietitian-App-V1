import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Choose your plan to get personalized nutrition guidance from a Registered Dietitian.',
};

export default function PricingPage() {
  const plans = [
    {
      name: 'Beta',
      price: 'Free',
      description: 'Get started with our public tools',
      cta: 'Start Free',
      popular: false,
      features: [
        'Macro calculator tool',
        'Nutrition type quiz',
        'Public educational content',
        'Basic support via email',
        'No personalized guide',
      ],
      excluded: [
        'Personalized protocol',
        'Ongoing adjustments',
        'Priority support',
        'Supplementation recommendations',
      ],
    },
    {
      name: 'Starter',
      price: '$199',
      period: 'one-time',
      description: 'Your personalized nutrition foundation',
      cta: 'Get Started',
      popular: true,
      features: [
        'Full intake assessment',
        'Nutrition type classification',
        'Personalized macro targets',
        '20-section nutrition guide',
        'Meal timing recommendations',
        'Initial supplementation plan',
        'Email support (30 days)',
        'One adjustment consultation',
      ],
      excluded: [
        'Ongoing coaching',
        'Quarterly check-ins',
        'Priority support',
      ],
    },
    {
      name: 'Premium',
      price: '$499',
      period: 'per quarter',
      description: 'Comprehensive ongoing support',
      cta: 'Get Premium',
      popular: false,
      features: [
        'Everything in Starter',
        'Quarterly check-in calls',
        'Unlimited adjustments',
        'Advanced macro cycling strategies',
        'Supplement protocol updates',
        'Priority email support',
        'Phase-based adjustments',
        'Body composition tracking guidance',
        'Training integration adjustments',
      ],
      excluded: [],
    },
  ];

  const faqItems = [
    {
      question: 'Is there a free trial?',
      answer:
        'Yes! Try our free macro calculator and nutrition type quiz to get a sense of how we approach nutrition assessment. These tools are powered by the same clinical engine that informs your personalized protocol.',
    },
    {
      question: 'What\'s included in the personalized guide?',
      answer:
        'Your 20-section guide covers: macronutrient targets, calorie targets for your goal, meal timing strategies, food lists (whole foods focus), supplement recommendations (optional, through Pure Encapsulations), hydration and electrolyte strategy, anti-inflammatory food choices (if applicable), gut health protocol (if needed), training fuel strategy, and detailed tracking instructions.',
    },
    {
      question: 'Can I upgrade or change my plan?',
      answer:
        'Absolutely. You can upgrade from Beta to Starter or Starter to Premium at any time. If you upgrade mid-month, we\'ll prorate fairly. If you downgrade, your service continues through the end of your current billing period.',
    },
    {
      question: 'What if my protocol isn\'t working?',
      answer:
        'With Starter, you get one adjustment consultation. With Premium, you get unlimited adjustments and quarterly check-ins to fine-tune your protocol. Real bodies change. Real protocols need to adjust. That\'s built in.',
    },
    {
      question: 'Is there a refund policy?',
      answer:
        'Yes. If you\'re not satisfied with your personalized guide within 7 days of receiving it, we\'ll provide a full refund. No questions asked. We stand behind our work.',
    },
    {
      question: 'Do I have to buy supplements?',
      answer:
        'No. Supplementation is always optional and recommended only when your nutrition alone can\'t meet specific needs (e.g., microbiome support, anti-inflammatory needs). Your guide includes supplement recommendations with Pure Encapsulations partner pricing, but you\'re never required to purchase.',
    },
    {
      question: 'How is this different from generic online nutrition plans?',
      answer:
        'Sandra is a Registered Dietitian with an MS in Nutrition and Exercise Physiology certification. Your protocol isn\'t templated or algorithm-generated—it\'s built specifically for your body, symptoms, training, and goals. The clinical engine is deterministic (transparent, not AI black-box), and adjustments are made by a qualified professional.',
    },
    {
      question: 'Can I cancel anytime?',
      answer:
        'Yes. Beta is free, so no cancellation needed. Starter is a one-time purchase with 7-day satisfaction guarantee. Premium subscribers can cancel anytime, though you\'ll continue service through the end of your paid quarter.',
    },
  ];

  return (
    <>
      <div className="bg-light-bg py-16">
        <div className="container-max">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-heading font-bold text-dark-text mb-4">
              Simple, Transparent Pricing
            </h1>
            <p className="text-xl text-gray-600">
              Choose the plan that fits your goals. Start free, upgrade anytime.
            </p>
          </div>

          {/* Pricing Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-12">
            {plans.map((plan, idx) => (
              <Card
                key={idx}
                variant={plan.popular ? 'elevated' : 'default'}
                className={`flex flex-col ${plan.popular ? 'ring-2 ring-primary-gold md:scale-105' : ''}`}
              >
                {plan.popular && (
                  <div className="mb-4 inline-block bg-primary-gold text-white px-3 py-1 rounded-full text-sm font-medium w-fit">
                    Most Popular
                  </div>
                )}

                <h3 className="font-heading font-bold text-2xl text-dark-text mb-2">
                  {plan.name}
                </h3>
                <p className="text-gray-600 text-sm mb-4">{plan.description}</p>

                <div className="mb-6">
                  <span className="text-4xl font-heading font-bold text-primary-gold">
                    {plan.price}
                  </span>
                  {plan.period && (
                    <span className="text-gray-600 text-sm ml-2">
                      {plan.period}
                    </span>
                  )}
                </div>

                <Link href="/signup" className="mb-6">
                  <Button className="w-full">{plan.cta}</Button>
                </Link>

                <div className="flex-1">
                  <p className="font-heading font-semibold text-dark-text mb-4 text-sm">
                    Included:
                  </p>
                  <ul className="space-y-3 mb-6">
                    {plan.features.map((feature, i) => (
                      <li key={i} className="flex gap-3 text-sm text-gray-600">
                        <span className="text-primary-gold font-bold flex-shrink-0">
                          ✓
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {plan.excluded.length > 0 && (
                    <>
                      <p className="font-heading font-semibold text-dark-text mb-3 text-sm mt-4">
                        Not included:
                      </p>
                      <ul className="space-y-2">
                        {plan.excluded.map((item, i) => (
                          <li key={i} className="flex gap-3 text-sm text-gray-400">
                            <span className="flex-shrink-0">—</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {/* Feature Comparison Table */}
          <div className="max-w-5xl mx-auto mt-16">
            <h2 className="text-3xl font-heading font-bold text-dark-text mb-8 text-center">
              Detailed Feature Comparison
            </h2>

            <div className="overflow-x-auto bg-white rounded-lg shadow-md">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-light-bg">
                    <th className="px-6 py-4 text-left font-heading font-semibold text-dark-text">
                      Feature
                    </th>
                    <th className="px-6 py-4 text-center font-heading font-semibold text-dark-text">
                      Beta
                    </th>
                    <th className="px-6 py-4 text-center font-heading font-semibold text-dark-text">
                      Starter
                    </th>
                    <th className="px-6 py-4 text-center font-heading font-semibold text-dark-text">
                      Premium
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    {
                      name: 'Macro Calculator',
                      beta: '✓',
                      starter: '✓',
                      premium: '✓',
                    },
                    {
                      name: 'Nutrition Type Quiz',
                      beta: '✓',
                      starter: '✓',
                      premium: '✓',
                    },
                    {
                      name: 'Personalized Guide',
                      beta: '—',
                      starter: '✓',
                      premium: '✓',
                    },
                    {
                      name: 'Intake Assessment',
                      beta: '—',
                      starter: '✓',
                      premium: '✓',
                    },
                    {
                      name: 'Initial Macro Targets',
                      beta: '—',
                      starter: '✓',
                      premium: '✓',
                    },
                    {
                      name: 'Supplement Plan',
                      beta: '—',
                      starter: '✓',
                      premium: '✓',
                    },
                    {
                      name: 'Email Support',
                      beta: 'Basic (7 days)',
                      starter: '30 days',
                      premium: 'Priority',
                    },
                    {
                      name: 'Adjustments',
                      beta: '—',
                      starter: '1 included',
                      premium: 'Unlimited',
                    },
                    {
                      name: 'Quarterly Check-ins',
                      beta: '—',
                      starter: '—',
                      premium: '✓',
                    },
                    {
                      name: 'Protocol Refinement',
                      beta: '—',
                      starter: 'Manual',
                      premium: 'Ongoing',
                    },
                  ].map((row, idx) => (
                    <tr
                      key={idx}
                      className={`border-b border-gray-200 ${
                        idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                      }`}
                    >
                      <td className="px-6 py-4 font-medium text-dark-text">
                        {row.name}
                      </td>
                      <td className="px-6 py-4 text-center text-gray-600">
                        {row.beta}
                      </td>
                      <td className="px-6 py-4 text-center text-gray-600">
                        {row.starter}
                      </td>
                      <td className="px-6 py-4 text-center text-gray-600">
                        {row.premium}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ Section */}
      <section className="py-16 bg-white">
        <div className="container-max">
          <h2 className="text-3xl font-heading font-bold text-dark-text mb-12 text-center">
            Frequently Asked Questions
          </h2>

          <div className="max-w-3xl mx-auto space-y-6">
            {faqItems.map((item, idx) => (
              <Card key={idx}>
                <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                  {item.question}
                </h3>
                <p className="text-gray-600 leading-relaxed">{item.answer}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 bg-light-bg">
        <div className="container-max">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl font-heading font-bold text-dark-text mb-4">
              Ready to Transform Your Nutrition?
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              Start with the free tools. Upgrade to personalized guidance when you're ready. No commitment, no surprise fees.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/tools/macro-calculator">
                <Button size="lg" variant="secondary">
                  Try Free Tools
                </Button>
              </Link>
              <Link href="/signup">
                <Button size="lg">Get Started</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
