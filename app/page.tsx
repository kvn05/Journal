import { AppShell } from '@/components/AppShell';
import { CalendarHome } from '@/components/CalendarHome';
import { requirePageAuth } from '@/lib/server-guard';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await requirePageAuth();
  return (
    <AppShell>
      <CalendarHome />
    </AppShell>
  );
}
