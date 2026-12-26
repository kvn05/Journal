import { AppShell } from '@/components/AppShell';
import { SettingsView } from '@/components/SettingsView';
import { requirePageAuth } from '@/lib/server-guard';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  await requirePageAuth();
  return (
    <AppShell>
      <SettingsView />
    </AppShell>
  );
}
