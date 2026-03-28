import Link from 'next/link';

export const metadata = {
  title: 'Dashboard',
};

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Welcome to your nutrition dashboard</p>
      </div>

      <div className="card border-2 border-primary-gold bg-white">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary-gold mb-2">
              Personalized Guide
            </p>
            <h2 className="text-2xl font-bold text-dark-text mb-2">
              Start making your guide
            </h2>
            <p className="text-gray-600 max-w-2xl">
              Begin with your nutrition type assessment so we can build your guide
              around your symptoms, training style, and goals.
            </p>
          </div>

          <Link
            href="/tools/nutrition-type"
            className="inline-flex items-center justify-center rounded-lg bg-primary-gold px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-secondary-gold"
          >
            Start Guide Intake
          </Link>
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        <div className="card">
          <h3 className="text-xl font-bold mb-4">Guide Builder</h3>
          <p className="text-gray-600 mb-4">
            Use the assessment flow to start your personalized nutrition guide.
          </p>
          <Link
            href="/tools/nutrition-type"
            className="font-semibold text-primary-gold hover:text-secondary-gold"
          >
            Make my guide
          </Link>
        </div>

        <div className="card">
          <h3 className="text-xl font-bold mb-4">Macro Calculator</h3>
          <p className="text-gray-600 mb-4">
            Estimate your starting macros while your full guide is being built.
          </p>
          <Link
            href="/tools/macro-calculator"
            className="font-semibold text-primary-gold hover:text-secondary-gold"
          >
            Open calculator
          </Link>
        </div>

        <div className="card">
          <h3 className="text-xl font-bold mb-4">Progress</h3>
          <p className="text-gray-600">
            Your dashboard will show guide updates and progress tracking here.
          </p>
        </div>
      </div>
    </div>
  );
}
