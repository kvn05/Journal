import { redirect } from 'next/navigation';
import { isAuthConfigured, isAuthenticated } from '@/lib/auth';
import { LoginView } from '@/components/LoginView';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (isAuthConfigured() && (await isAuthenticated())) {
    redirect('/');
  }
  return <LoginView />;
}
