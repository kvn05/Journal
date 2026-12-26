import { notFound } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { JournalEditor } from '@/components/JournalEditor';
import { isValidDateKey } from '@/lib/dates';
import { requirePageAuth } from '@/lib/server-guard';

export const dynamic = 'force-dynamic';

export default async function EntryPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  await requirePageAuth();
  const { date } = await params;

  if (!isValidDateKey(date)) {
    notFound();
  }

  return (
    <AppShell>
      <JournalEditor date={date} />
    </AppShell>
  );
}
