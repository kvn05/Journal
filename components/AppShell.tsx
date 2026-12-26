'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, Feather, Moon, Search, Settings, Sun, Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getLocalToday } from '@/lib/dates';
import { useTheme } from '@/components/ThemeProvider';
import { usePwa } from '@/components/PwaManager';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { canInstall, isStandalone, promptInstall } = usePwa();
  const [todayKey, setTodayKey] = useState<string>('');
  const [dismissInstall, setDismissInstall] = useState(false);

  useEffect(() => {
    setTodayKey(getLocalToday());
  }, []);

  const todayHref = todayKey ? `/entry/${todayKey}` : '/today';

  const navItems = [
    {
      label: 'Calendar',
      href: '/',
      icon: CalendarDays,
      active: pathname === '/',
    },
    {
      label: 'Today',
      href: todayHref,
      icon: Feather,
      active:
        pathname === '/today' || (Boolean(todayKey) && pathname === `/entry/${todayKey}`),
    },
    {
      label: 'Search',
      href: '/search',
      icon: Search,
      active: pathname.startsWith('/search'),
    },
    {
      label: 'Settings',
      href: '/settings',
      icon: Settings,
      active: pathname.startsWith('/settings'),
    },
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-paper text-ink">
      {/* Desktop & Tablet Top Header */}
      <header className="sticky top-0 z-30 border-b border-border-soft bg-paper/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-paper shadow-xs transition-transform group-active:scale-95">
              <span className="font-serif text-base font-semibold leading-none">F</span>
            </span>
            <span className="font-serif text-xl font-medium tracking-tight text-ink">
              Folio
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    item.active
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={item.active ? 2.2 : 1.8} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-soft bg-surface text-ink-muted transition-colors hover:text-ink hover:bg-surface-muted"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Install prompt pill (Android / Desktop Chrome when eligible) */}
      {canInstall && !isStandalone && !dismissInstall && (
        <div className="mx-auto w-full max-w-3xl px-4 pt-3 sm:px-6">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-soft bg-surface px-4 py-2.5 shadow-xs">
            <div className="flex items-center gap-2.5 text-sm">
              <Download className="h-4 w-4 shrink-0 text-accent" />
              <span className="text-ink-muted">
                Install <strong className="font-medium text-ink">Folio</strong> on your home screen for quick daily writing.
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => promptInstall()}
                className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-white hover:opacity-90 transition-opacity"
              >
                Install
              </button>
              <button
                type="button"
                onClick={() => setDismissInstall(true)}
                className="rounded-full px-2 py-1 text-xs text-ink-muted hover:text-ink"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-5 pb-28 sm:px-6 md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border-soft bg-paper/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                  item.active ? 'text-accent' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    item.active ? 'bg-accent-soft' : ''
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={item.active ? 2.2 : 1.75} />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
