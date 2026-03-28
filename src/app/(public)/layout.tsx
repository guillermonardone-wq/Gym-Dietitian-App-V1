import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';

interface PublicLayoutProps {
  children: React.ReactNode;
}

export const metadata: Metadata = {
  robots: {
    index: true,
    follow: true,
  },
};

function Navigation() {
  return (
    <nav className="sticky top-0 z-50 bg-light-bg border-b border-gray-200">
      <div className="container-max flex items-center justify-between py-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="text-2xl font-bold text-primary-gold font-heading">
            TGD
          </div>
          <span className="hidden sm:inline text-dark-text font-heading font-semibold">
            The Gym Dietitian
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          <Link
            href="/about"
            className="text-dark-text hover:text-primary-gold transition-colors"
          >
            About
          </Link>
          <Link
            href="/#how-it-works"
            className="text-dark-text hover:text-primary-gold transition-colors"
          >
            How It Works
          </Link>
          <Link
            href="/tools/macro-calculator"
            className="text-dark-text hover:text-primary-gold transition-colors"
          >
            Tools
          </Link>
          <Link
            href="/pricing"
            className="text-dark-text hover:text-primary-gold transition-colors"
          >
            Pricing
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/signin">
            <Button variant="ghost" size="sm">
              Login
            </Button>
          </Link>
          <Link href="/signup">
            <Button size="sm">Get Started</Button>
          </Link>
        </div>
      </div>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="bg-dark-text text-white">
      <div className="container-max py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          <div>
            <div className="text-2xl font-bold text-primary-gold font-heading mb-2">
              TGD
            </div>
            <p className="text-gray-300 text-sm">
              Professional nutrition guidance for fitness enthusiasts. Evidence-based, behavior-first, no judgment.
            </p>
          </div>

          <div>
            <h4 className="font-heading font-semibold text-white mb-4">
              Product
            </h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li>
                <Link href="/tools/macro-calculator" className="hover:text-primary-gold">
                  Macro Calculator
                </Link>
              </li>
              <li>
                <Link href="/tools/nutrition-type" className="hover:text-primary-gold">
                  Nutrition Type Quiz
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-primary-gold">
                  Pricing
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-heading font-semibold text-white mb-4">
              Company
            </h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li>
                <Link href="/about" className="hover:text-primary-gold">
                  About
                </Link>
              </li>
              <li>
                <a href="#" className="hover:text-primary-gold">
                  Blog
                </a>
              </li>
              <li>
                <a href="mailto:hello@thegymdietitian.com" className="hover:text-primary-gold">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-heading font-semibold text-white mb-4">
              Legal
            </h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li>
                <a href="#" className="hover:text-primary-gold">
                  Privacy
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-primary-gold">
                  Terms
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-primary-gold">
                  Disclaimer
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-700 pt-8">
          <p className="text-sm text-gray-400 text-center">
            &copy; {new Date().getFullYear()} The Gym Dietitian. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default function PublicLayout({ children }: PublicLayoutProps) {
  return (
    <>
      <Navigation />
      <main className="min-h-screen">{children}</main>
      <Footer />
    </>
  );
}
