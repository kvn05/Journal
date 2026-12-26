'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { getLocalToday } from '@/lib/dates';

export default function TodayRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/entry/${getLocalToday()}`);
  }, [router]);

  return (
    <main className="min-h-dvh flex items-center justify-center bg-paper text-ink">
      <Loader2 className="h-6 w-6 animate-spin text-accent" />
    </main>
  );
}
