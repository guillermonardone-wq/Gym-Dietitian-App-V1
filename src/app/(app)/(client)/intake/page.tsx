import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { IntakeFlow } from './client';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Your Intake | The Gym Dietitian',
};

export default function IntakePage() {
  // The middleware sets X-User-ID on authenticated requests to protected pages.
  const userId = headers().get('x-user-id');
  if (!userId) {
    redirect('/signin');
  }
  return <IntakeFlow clientId={userId} />;
}
