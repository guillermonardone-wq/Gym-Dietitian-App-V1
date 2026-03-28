import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { JsonLd } from '@/components/schema/JsonLd';
import { organizationSchema } from '@/components/schema/schemas';
import { APP_NAME, APP_DESCRIPTION, APP_URL } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Home',
  description: APP_DESCRIPTION,
  openGraph: {
    title: APP_NAME,
    description: APP_DESCRIPTION,
    type: 'website',
    url: APP_URL,
  },
};

export default function HomePage() {
  return (
    <>
      <JsonLd schema={organizationSchema} />

      {/* Hero Section */}
      <section className="py-20 md:py-32 bg-gradient-to-b from-light-bg to-white">
        <div className="container-max">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-6xl font-heading font-bold text-dark-text mb-4 leading-tight">
              Nutrition That Works With Your Body, Not Against It
            </h1>
            <p className="text-lg md:text-xl text-gray-600 mb-4">
              Science-backed macro calculations and personalized nutrition protocols from a Registered Dietitian who gets your fitness goals.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mb-8">
              <span className="text-sm text-gray-500 font-medium">
                MS Nutrition • RD/LD • Exercise Physiologist
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/tools/nutrition-type">
                <Button size="lg">Get Your Custom Guide</Button>
              </Link>
              <Link href="#how-it-works">
                <Button size="lg" variant="outline">
                  Learn How It Works
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Bar */}
      <section className="py-12 bg-white border-y border-gray-200">
        <div className="container-max">
          <p className="text-center text-dark-text font-heading font-semibold mb-6">
            Professional Credentials & Expertise
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4">
              <div className="text-primary-gold font-heading font-bold text-lg mb-2">
                RD/LD
              </div>
              <p className="text-sm text-gray-600">
                Registered Dietitian Licensed
              </p>
            </div>
            <div className="text-center p-4">
              <div className="text-primary-gold font-heading font-bold text-lg mb-2">
                EP-C
              </div>
              <p className="text-sm text-gray-600">
                Certified Exercise Physiologist
              </p>
            </div>
            <div className="text-center p-4">
              <div className="text-primary-gold font-heading font-bold text-lg mb-2">
                CPT
              </div>
              <p className="text-sm text-gray-600">
                Certified Personal Trainer
              </p>
            </div>
            <div className="text-center p-4">
              <div className="text-primary-gold font-heading font-bold text-lg mb-2">
                Pure Encapsulations
              </div>
              <p className="text-sm text-gray-600">
                Ambassador Partner
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-light-bg">
        <div className="container-max">
          <h2 className="text-3xl md:text-4xl font-heading font-bold text-dark-text text-center mb-4">
            How It Works
          </h2>
          <p className="text-lg text-gray-600 text-center mb-12 max-w-2xl mx-auto">
            Four simple steps to unlock your personalized nutrition protocol
          </p>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Complete Intake',
                description:
                  'Tell us about your measurements, training, symptoms, and goals through our guided form.',
              },
              {
                step: '02',
                title: 'Get Classified',
                description:
                  'Our clinical engine analyzes your data and determines your ideal nutrition protocol.',
              },
              {
                step: '03',
                title: 'Receive Guide',
                description:
                  'Get a detailed 20-section personalized guide with macros, meal timing, and supplementation.',
              },
              {
                step: '04',
                title: 'Start Program',
                description:
                  'Begin your protocol with ongoing support, adjustments, and real results.',
              },
            ].map((item, idx) => (
              <Card key={idx} variant="bordered">
                <div className="text-primary-gold font-heading font-bold text-3xl mb-4">
                  {item.step}
                </div>
                <h3 className="font-heading font-semibold text-dark-text mb-3">
                  {item.title}
                </h3>
                <p className="text-gray-600 text-sm">{item.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* What Makes This Different */}
      <section className="py-20 bg-white">
        <div className="container-max">
          <h2 className="text-3xl md:text-4xl font-heading font-bold text-dark-text text-center mb-4">
            What Makes This Different
          </h2>
          <p className="text-lg text-gray-600 text-center mb-12 max-w-2xl mx-auto">
            Not another generic fitness app. Built on clinical nutrition science.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Card>
              <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                ✓ RD-Supervised AI Engine
              </h3>
              <p className="text-gray-600">
                Our classification and macro calculations run deterministically—no black box. Every decision is transparent and based on clinical evidence.
              </p>
            </Card>

            <Card>
              <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                ✓ Personalized Macro Targets
              </h3>
              <p className="text-gray-600">
                Not one-size-fits-all macros. Your targets adjust for your body, training frequency, goals, and clinical presentation.
              </p>
            </Card>

            <Card>
              <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                ✓ 20-Section Customized Guide
              </h3>
              <p className="text-gray-600">
                Your guide covers macros, meal timing, nutrient supplementation, anti-inflammatory protocols, gut health, and more—all built for your classification.
              </p>
            </Card>

            <Card>
              <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                ✓ Behavior First, Not Restriction
              </h3>
              <p className="text-gray-600">
                We focus on sustainable habits, not deprivation. Your nutrition plan supports your training and your life.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* Social Proof Placeholder */}
      <section className="py-20 bg-light-bg">
        <div className="container-max">
          <h2 className="text-3xl md:text-4xl font-heading font-bold text-dark-text text-center mb-12">
            Trusted by Fitness Professionals
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                quote:
                  "Sandra's nutrition protocols transformed my body composition without sacrificing my training performance.",
                author: 'Alex M.',
                role: 'Competitive Figure Athlete',
              },
              {
                quote:
                  'Finally, macro advice that actually aligns with science and respects my body. No shame, just results.',
                author: 'Jamie L.',
                role: 'Strength Coach',
              },
              {
                quote:
                  'The personalization is incredible. My protocol accounts for my GI issues and training splits in a way generic plans never did.',
                author: 'Taylor B.',
                role: 'Bodybuilder',
              },
            ].map((item, idx) => (
              <Card key={idx}>
                <p className="text-gray-600 mb-4 italic">"{item.quote}"</p>
                <p className="font-heading font-semibold text-dark-text">
                  {item.author}
                </p>
                <p className="text-sm text-gray-500">{item.role}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 bg-white">
        <div className="container-max">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-dark-text mb-4">
              Ready to Transform Your Nutrition?
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              Get your personalized macro guide and nutrition protocol in minutes. No guesswork, no judgment.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/tools/nutrition-type">
                <Button size="lg">Take the Nutrition Type Quiz</Button>
              </Link>
              <Link href="/tools/macro-calculator">
                <Button size="lg" variant="secondary">
                  Calculate Your Macros
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
