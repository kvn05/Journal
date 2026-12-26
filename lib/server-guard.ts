import { redirect } from 'next/navigation';
import { isAuthConfigured, isAuthenticated } from '@/lib/auth';

export async function requirePageAuth(): Promise<void> {
  if (!isAuthConfigured()) {
    redirect('/login');
  }
  const ok = await isAuthenticated();
  if (!ok) {
    redirect('/login');
  }
}
