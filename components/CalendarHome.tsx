'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Feather,
  ImageIcon,
  Sparkles,
} from 'lucide-react';
import {
  formatLongDate,
  formatMonthHeading,
  formatShortDate,
  getLocalToday,
} from '@/lib/dates';
import { getMoodById, type CalendarDaySummary } from '@/lib/types';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarHome() {
  const router = useRouter();
  const [todayKey, setTodayKey] = useState('');
  const [currentMonth, setCurrentMonth] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [entriesMap, setEntriesMap] = useState<Record<string, CalendarDaySummary>>({});
  const [recentEntries, setRecentEntries] = useState<CalendarDaySummary[]>([]);
  const [loadingMonth, setLoadingMonth] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const today = getLocalToday();
    setTodayKey(today);
    setSelectedDate(today);
    setCurrentMonth(today.slice(0, 7));
  }, []);

  const fetchMonth = useCallback(async (monthKey: string) => {
    if (!monthKey) return;
    setLoadingMonth(true);
    setError(null);
    try {
      const res = await fetch(`/api/entries?month=${encodeURIComponent(monthKey)}`, {
        cache: 'no-store',
      });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load calendar entries.');

      const map: Record<string, CalendarDaySummary> = {};
      for (const item of data.entries as CalendarDaySummary[]) {
        map[item.date] = item;
      }
      setEntriesMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach your journal.');
    } finally {
      setLoadingMonth(false);
    }
  }, [router]);

  const fetchRecent = useCallback(async () => {
    try {
      const res = await fetch('/api/entries?recent=1&limit=5', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setRecentEntries(data.entries || []);
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    if (currentMonth) fetchMonth(currentMonth);
  }, [currentMonth, fetchMonth]);

  useEffect(() => {
    fetchRecent();
  }, [fetchRecent]);

  const calendarDays = useMemo(() => {
    if (!currentMonth) return [];
    const monthStart = startOfMonth(parseISO(`${currentMonth}-01`));
    const monthEnd = endOfMonth(monthStart);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [currentMonth]);

  const monthCount = useMemo(() => Object.keys(entriesMap).length, [entriesMap]);

  const shiftMonth = (delta: number) => {
    if (!currentMonth) return;
    const base = parseISO(`${currentMonth}-01`);
    const next = delta > 0 ? addMonths(base, 1) : subMonths(base, 1);
    setCurrentMonth(format(next, 'yyyy-MM'));
  };

  const jumpToToday = () => {
    const today = getLocalToday();
    setTodayKey(today);
    setSelectedDate(today);
    setCurrentMonth(today.slice(0, 7));
    router.push(`/entry/${today}`);
  };

  const selectedEntry = selectedDate ? entriesMap[selectedDate] : undefined;
  const selectedMood = getMoodById(selectedEntry?.mood);

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Today CTA */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">
            {todayKey ? formatLongDate(todayKey) : 'Personal Journal'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
            Your Daily Pages
          </h1>
        </div>
        <button
          type="button"
          onClick={jumpToToday}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-all hover:opacity-95 active:scale-[0.98]"
        >
          <Feather className="h-4 w-4" />
          Write Today
        </button>
      </section>

      {/* Calendar Card */}
      <section className="rounded-3xl border border-border-soft bg-surface p-4 shadow-xs sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl font-medium text-ink">
              {currentMonth ? formatMonthHeading(currentMonth) : 'Loading…'}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {loadingMonth
                ? 'Checking entries…'
                : `${monthCount} ${monthCount === 1 ? 'entry' : 'entries'} this month`}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-soft bg-paper text-ink-muted transition-colors hover:text-ink hover:bg-surface-muted"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const today = getLocalToday();
                setSelectedDate(today);
                setCurrentMonth(today.slice(0, 7));
              }}
              className="rounded-full border border-border-soft bg-paper px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink hover:bg-surface-muted"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-soft bg-paper text-ink-muted transition-colors hover:text-ink hover:bg-surface-muted"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekday labels */}
        <div className="mb-2 grid grid-cols-7 text-center">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-1 text-[11px] font-medium uppercase tracking-wider text-ink-muted"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarDays.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const inMonth = currentMonth
              ? isSameMonth(day, parseISO(`${currentMonth}-01`))
              : true;
            const entry = entriesMap[key];
            const isToday = key === todayKey;
            const isSelected = key === selectedDate;
            const mood = getMoodById(entry?.mood);

            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSelectedDate(key);
                  router.push(`/entry/${key}`);
                }}
                className={`group relative flex h-12 sm:h-14 flex-col items-center justify-center rounded-2xl transition-all ${
                  isSelected
                    ? 'bg-accent-soft text-ink ring-1 ring-accent/40'
                    : isToday
                    ? 'bg-surface-muted text-ink font-semibold'
                    : inMonth
                    ? 'text-ink hover:bg-surface-muted/80'
                    : 'text-ink-muted/40 hover:bg-surface-muted/40'
                }`}
              >
                <span
                  className={`text-sm tabular-nums ${
                    isToday ? 'font-semibold text-accent' : 'font-normal'
                  }`}
                >
                  {format(day, 'd')}
                </span>
                <span className="mt-1 flex h-1.5 items-center gap-0.5">
                  {entry ? (
                    <>
                      <span
                        className="h-1.5 w-1.5 rounded-full transition-transform group-hover:scale-125"
                        style={{ backgroundColor: mood?.color || 'var(--accent)' }}
                      />
                      {entry.imageCount > 0 && (
                        <span className="h-1 w-1 rounded-full bg-ink-muted/60" />
                      )}
                    </>
                  ) : isToday ? (
                    <span className="h-1 w-1 rounded-full bg-accent/50" />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-4 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}
      </section>

      {/* Selected Day Snapshot */}
      {selectedDate && (
        <section className="rounded-3xl border border-border-soft bg-surface p-5 shadow-xs">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <span>{formatShortDate(selectedDate)}</span>
                {selectedMood && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-ink">
                    <span>{selectedMood.emoji}</span>
                    {selectedMood.label}
                  </span>
                )}
                {selectedEntry && selectedEntry.imageCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-ink-muted">
                    <ImageIcon className="h-3.5 w-3.5" />
                    {selectedEntry.imageCount}
                  </span>
                )}
              </div>
              <h3 className="mt-1.5 font-serif text-xl font-medium text-ink truncate">
                {selectedEntry?.title || (selectedEntry ? 'Untitled reflection' : 'Blank page')}
              </h3>
              <p className="mt-1 text-sm text-ink-muted line-clamp-2">
                {selectedEntry?.snippet ||
                  'Tap to capture a thought, memory, or moment from this day.'}
              </p>
            </div>
            <Link
              href={`/entry/${selectedDate}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-soft bg-paper px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-muted"
            >
              {selectedEntry ? 'Open' : 'Write'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* Recent Memories */}
      {recentEntries.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              Recent Entries
            </h2>
            <Link href="/search" className="text-xs font-medium text-accent hover:underline">
              Browse all
            </Link>
          </div>
          <div className="space-y-2.5">
            {recentEntries.map((item) => {
              const mood = getMoodById(item.mood);
              return (
                <Link
                  key={item.date}
                  href={`/entry/${item.date}`}
                  className="block rounded-2xl border border-border-soft bg-surface px-4 py-3.5 transition-colors hover:border-accent/40 hover:bg-surface-muted/30"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                    <span className="font-medium text-ink/80">{formatShortDate(item.date)}</span>
                    <div className="flex items-center gap-2">
                      {item.imageCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <ImageIcon className="h-3.5 w-3.5" />
                          {item.imageCount}
                        </span>
                      )}
                      {mood && <span>{mood.emoji}</span>}
                    </div>
                  </div>
                  {item.title && (
                    <p className="mt-1 font-serif text-base font-medium text-ink truncate">
                      {item.title}
                    </p>
                  )}
                  {item.snippet && (
                    <p className="mt-0.5 text-sm text-ink-muted line-clamp-2">{item.snippet}</p>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
