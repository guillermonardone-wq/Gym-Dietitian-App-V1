import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { JsonLd } from '@/components/schema/JsonLd';
import { personSchema, medicalBusinessSchema } from '@/components/schema/schemas';

export const metadata: Metadata = {
  title: 'About Sandra',
  description: 'Meet Sandra Gaemmerler, MS RD/LD EP-C. Registered Dietitian, Exercise Physiologist, and founder of The Gym Dietitian.',
};

export default function AboutPage() {
  return (
    <>
      <JsonLd schema={personSchema} />
      <JsonLd schema={medicalBusinessSchema} />

      <div className="bg-light-bg py-16">
        <div className="container-max">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-heading font-bold text-dark-text mb-4">
              About Sandra
            </h1>
            <p className="text-xl text-gray-600">
              Registered Dietitian • Exercise Physiologist • Evidence-Based Nutrition Specialist
            </p>
          </div>

          {/* Professional Photo Placeholder */}
          <div className="max-w-2xl mx-auto mb-12">
            <div className="bg-gray-300 rounded-lg overflow-hidden aspect-square mb-8 flex items-center justify-center">
              <div className="text-center">
                <p className="text-gray-600 font-medium">Professional Photo</p>
                <p className="text-gray-500 text-sm">Replace with actual image</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Triple Credentials */}
      <section className="py-16 bg-white">
        <div className="container-max">
          <h2 className="text-3xl font-heading font-bold text-dark-text text-center mb-12">
            Professional Credentials
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
            <Card>
              <div className="text-primary-gold font-heading font-bold text-4xl mb-4">
                RD/LD
              </div>
              <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                Registered Dietitian / Licensed Dietitian
              </h3>
              <p className="text-gray-600 mb-4">
                Sandra completed her bachelor's degree in Nutrition and earned the Registered Dietitian (RD) credential through the Commission on Dietetic Registration. She holds her state license in North Carolina and maintains continuing education requirements annually.
              </p>
              <p className="text-gray-600 text-sm">
                This credential ensures she meets the highest standards of nutrition science and clinical practice.
              </p>
            </Card>

            <Card>
              <div className="text-primary-gold font-heading font-bold text-4xl mb-4">
                EP-C
              </div>
              <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                Certified Exercise Physiologist
              </h3>
              <p className="text-gray-600 mb-4">
                Sandra earned her Master's degree in Exercise Physiology and holds the EP-C certification from the American College of Sports Medicine (ACSM). She combines exercise science with nutrition to create protocols that work with your training, not against it.
              </p>
              <p className="text-gray-600 text-sm">
                Her dual expertise in exercise science and nutrition is rare and valuable.
              </p>
            </Card>

            <Card>
              <div className="text-primary-gold font-heading font-bold text-4xl mb-4">
                CPT
              </div>
              <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                Certified Personal Trainer
              </h3>
              <p className="text-gray-600 mb-4">
                Beyond credentials, Sandra has hands-on experience coaching athletes and fitness enthusiasts. She understands the demands of training, periodization, recovery, and the real-world challenges of dieting while maintaining performance.
              </p>
              <p className="text-gray-600 text-sm">
                She speaks your language because she lives this world.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* Sandra's Story */}
      <section className="py-16 bg-light-bg">
        <div className="container-max">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-3xl font-heading font-bold text-dark-text mb-8">
              From Bodybuilder to Registered Dietitian
            </h2>

            <div className="space-y-6 text-gray-600 leading-relaxed">
              <p>
                Sandra's journey into nutrition wasn't academic—it was personal. As a competitive bodybuilder competing in the NPC, she experienced firsthand the gaps between generic macro advice and what actually works for a body composition athlete. Coaches threw numbers at her. Supplements promised magic. Food was either perfect or poison.
              </p>

              <p>
                She realized that the fitness industry's approach to nutrition was backwards. It prioritized restriction, shame, and perfectionism over sustainable behavior and metabolic reality. So she went back to school—not just to study nutrition, but to understand the physiology behind it.
              </p>

              <p>
                Her Master's degree in Nutrition combined with her Exercise Physiology certification and competitive experience created something different: a framework that bridges clinical nutrition science with real-world training demands. She's been a NPC Figure competitor, a WNBF qualifier, and a coach—so she understands the stakes.
              </p>

              <p>
                Today, Sandra builds personalized nutrition protocols that are grounded in evidence, supervised by clinical expertise, and informed by 15+ years of personal and professional experience in competitive fitness.
              </p>
            </div>

            <div className="mt-12 p-8 bg-white rounded-lg border-2 border-primary-gold">
              <p className="text-dark-text font-heading font-semibold mb-2">
                "Good nutrition isn't about being perfect. It's about being consistent and sustainable. My job is to remove the guesswork and shame, so you can focus on training hard and getting results."
              </p>
              <p className="text-primary-gold font-heading font-semibold">
                — Sandra
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pure Encapsulations */}
      <section className="py-16 bg-white">
        <div className="container-max">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-3xl font-heading font-bold text-dark-text mb-8 text-center">
              Pure Encapsulations Ambassador
            </h2>

            <Card className="border-2 border-primary-gold">
              <p className="text-gray-600 mb-4">
                Sandra is a Pure Encapsulations Ambassador, meaning she partners with one of the most trusted, pharmaceutical-grade supplement brands in the industry. Pure Encapsulations maintains rigorous quality standards—third-party testing, hypoallergenic formulations, and evidence-based supplementation protocols.
              </p>

              <p className="text-gray-600 mb-4">
                This partnership reflects Sandra's commitment to quality and science. When she recommends supplementation as part of your protocol, it's backed by clinical research and delivered through a brand she trusts personally.
              </p>

              <p className="text-gray-600">
                Your personalized guide may include Pure Encapsulations recommendations tailored to your classification, but supplementation is always optional and never marked up.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* Philosophy */}
      <section className="py-16 bg-light-bg">
        <div className="container-max">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-3xl font-heading font-bold text-dark-text mb-8 text-center">
              Sandra's Philosophy
            </h2>

            <div className="space-y-8">
              <Card>
                <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                  Evidence-Based, Not Trendy
                </h3>
                <p className="text-gray-600">
                  Your nutrition protocol is built on peer-reviewed research and clinical evidence—not the latest fitness fad or influencer trend. The science of nutrition is settled. Protein supports muscle. Proper calories support body composition goals. Whole foods support health. Sandra's protocols are built on what actually works.
                </p>
              </Card>

              <Card>
                <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                  Behavior First, Not Restriction
                </h3>
                <p className="text-gray-600">
                  You're an athlete. You have a life. A nutrition plan that requires 100% compliance is a plan you'll abandon. Sandra designs protocols around your behavior patterns, training schedule, and preferences. Sustainable beats perfect.
                </p>
              </Card>

              <Card>
                <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                  Clinical Thinking, Warm Delivery
                </h3>
                <p className="text-gray-600">
                  She doesn't shame you for how you've eaten in the past. She doesn't judge your food preferences or social life. But she also doesn't skip the clinical assessment—because clinical thinking is how you get real results. Warm, educated, and honest.
                </p>
              </Card>

              <Card>
                <h3 className="font-heading font-semibold text-dark-text mb-3 text-lg">
                  Your Metabolism Isn't "Broken"
                </h3>
                <p className="text-gray-600">
                  You might have done 20 diets. You might have hit a plateau. But that's not a broken metabolism—it's adaptation and the reality of body composition. Sandra's protocols account for this and include strategic adjustments to break through plateaus.
                </p>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-white">
        <div className="container-max">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl font-heading font-bold text-dark-text mb-4">
              Ready to Work Together?
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              Get your personalized nutrition protocol built by a registered dietitian who understands your training and goals.
            </p>
            <Link href="/tools/nutrition-type">
              <Button size="lg">Get Started</Button>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
