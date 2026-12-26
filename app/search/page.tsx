import { AppShell } from '@/components/AppShell';
import { SearchView } from '@/components/SearchView';
import { requirePageAuth } from '@/lib/server-guard';

export const dynamic = 'force-dynamic';

export default async function SearchPage() {
  await requirePageAuth();
  return (
    <AppShell>
      <SearchView />
    </AppShell>
  );
}
