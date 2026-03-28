import Link from 'next/link';
import { APP_NAME } from '@/lib/constants';

export const metadata = {
  title: 'Home',
};

const homeTiles = [
  {
    title: 'Expert Nutrition',
    description:
      'Learn how Sandra builds evidence-based nutrition systems around training, symptoms, and recovery.',
    href: '/about',
    cta: 'Meet Sandra',
  },
  {
    title: 'Goal-Oriented',
    description:
      'Start the guided intake and get matched to a nutrition approach built for your body and goals.',
    href: '/tools/nutrition-type',
    cta: 'Take the Quiz',
  },
  {
    title: 'Easy to Follow',
    description:
      'Use the macro calculator to get a practical starting point before moving into your full program.',
    href: '/tools/macro-calculator',
    cta: 'Calculate Macros',
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-light-bg">
      <div className="container-max py-20">
        <section className="page-header text-center">
          <h1 className="page-title text-5xl mb-4">{APP_NAME}</h1>
          <p className="page-subtitle text-xl mb-8">
            Professional nutrition and diet planning for fitness enthusiasts
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/tools/nutrition-type" className="btn-primary">
              Get Started
            </Link>
            <Link href="/about" className="btn-secondary">
              Learn More
            </Link>
          </div>
        </section>

        <section className="mt-20 grid md:grid-cols-3 gap-8">
          {homeTiles.map((tile) => (
            <Link
              key={tile.title}
              href={tile.href}
              className="card block focus:outline-none focus:ring-2 focus:ring-primary-gold focus:ring-offset-2 hover:-translate-y-1"
            >
              <h3 className="text-2xl font-bold mb-3 text-primary-gold">
                {tile.title}
              </h3>
              <p className="text-gray-600 mb-4">{tile.description}</p>
              <span className="font-medium text-primary-gold">{tile.cta} →</span>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}
