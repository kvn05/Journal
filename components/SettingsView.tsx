'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  FileJson,
  FileText,
  Flame,
  Hash,
  ImageIcon,
  LogOut,
  Monitor,
  Moon,
  Share,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react';
import { getLocalToday } from '@/lib/dates';
import { useTheme, type ThemeMode } from '@/components/ThemeProvider';
import { usePwa } from '@/components/PwaManager';
import type { JournalStatsDTO } from '@/lib/types';

export function SettingsView() {
  const router = useRouter();
  const { mode, setMode } = useTheme();
  const { canInstall, isStandalone, isIos, promptInstall } = usePwa();
  const [stats, setStats] = useState<JournalStatsDTO | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [exporting, setExporting] = useState<'json' | 'markdown' | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const today = getLocalToday();
    fetch(`/api/stats?today=${encodeURIComponent(today)}`, { cache: 'no-store' })
      .then((res) => {
        if (res.status === 401) {
          router.push('/login');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.stats) setStats(data.stats);
      })
      .finally(() => setLoadingStats(false));
  }, [router]);

  const handleExport = async (format: 'json' | 'markdown') => {
    setExporting(format);
    try {
      const res = await fetch(`/api/export?format=${format}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = getLocalToday();
      a.href = url;
      a.download = `daily-journal-backup-${stamp}.${format === 'markdown' ? 'md' : 'json'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(null);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHE' });
      }
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const themeOptions: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="space-y-6">
      <section>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">
          Preferences & Backup
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
          Settings
        </h1>
      </section>

      {/* Journal Overview Stats */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: 'Journal Entries',
            value: loadingStats ? '—' : stats?.totalEntries ?? 0,
            icon: BookOpen,
          },
          {
            label: 'Private Photos',
            value: loadingStats ? '—' : stats?.totalPhotos ?? 0,
            icon: ImageIcon,
          },
          {
            label: 'Unique Tags',
            value: loadingStats ? '—' : stats?.totalTags ?? 0,
            icon: Hash,
          },
          {
            label: 'Day Streak',
            value: loadingStats ? '—' : stats?.currentStreak ?? 0,
            icon: Flame,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-border-soft bg-surface p-4 shadow-xs"
            >
              <Icon className="h-4 w-4 text-accent" />
              <p className="mt-2 font-serif text-2xl font-medium text-ink tabular-nums">
                {card.value}
              </p>
              <p className="text-xs text-ink-muted">{card.label}</p>
            </div>
          );
        })}
      </section>

      {/* Export Backup */}
      <section className="rounded-3xl border border-border-soft bg-surface p-5 shadow-xs space-y-4">
        <div>
          <h2 className="font-serif text-xl font-medium text-ink">Local Backup Export</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Download all your journal entries anytime so you always own a local copy of your writing.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('json')}
            className="flex items-center justify-center gap-2 rounded-2xl border border-border-soft bg-paper px-4 py-3 text-sm font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-60"
          >
            <FileJson className="h-4 w-4 text-accent" />
            {exporting === 'json' ? 'Preparing JSON…' : 'Export as JSON'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('markdown')}
            className="flex items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 text-sm font-medium text-white shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            <FileText className="h-4 w-4" />
            {exporting === 'markdown' ? 'Preparing Markdown…' : 'Export as Markdown'}
          </button>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-3xl border border-border-soft bg-surface p-5 shadow-xs space-y-3">
        <h2 className="font-serif text-xl font-medium text-ink">Appearance</h2>
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-surface-muted p-1">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = mode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMode(opt.value)}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Install PWA */}
      <section className="rounded-3xl border border-border-soft bg-surface p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-accent" />
          <h2 className="font-serif text-xl font-medium text-ink">Home Screen App</h2>
        </div>

        {isStandalone ? (
          <p className="text-sm text-ink-muted">
            Folio is installed and running in standalone app mode.
          </p>
        ) : canInstall ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-muted">
              Install Folio for full-screen distraction-free writing straight from your home screen.
            </p>
            <button
              type="button"
              onClick={() => promptInstall()}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-95"
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </button>
          </div>
        ) : isIos ? (
          <p className="text-sm text-ink-muted leading-relaxed">
            On iPhone or iPad, tap the <Share className="inline h-3.5 w-3.5 mx-0.5 text-accent" /> Share button in Safari, then choose <strong className="font-medium text-ink">Add to Home Screen</strong>.
          </p>
        ) : (
          <p className="text-sm text-ink-muted leading-relaxed">
            Open your browser menu and select <strong className="font-medium text-ink">Install app</strong> or <strong className="font-medium text-ink">Add to Home screen</strong>.
          </p>
        )}
      </section>

      {/* Privacy & Session */}
      <section className="rounded-3xl border border-border-soft bg-surface p-5 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 shrink-0 text-accent mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-medium text-ink">Privacy & Security</h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Protected by your private PIN with HTTP-only session cookies. Photos are uploaded with Cloudinary <code className="text-xs">authenticated</code> delivery so they cannot be viewed without signed backend URLs.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={signingOut}
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 rounded-full border border-danger/30 bg-danger/10 px-4 py-2 text-xs font-medium text-danger transition-colors hover:bg-danger/15 disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" />
          {signingOut ? 'Locking…' : 'Lock & Sign Out'}
        </button>
      </section>
    </div>
  );
}
