'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Calendar, ImageIcon, Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import { formatShortDate } from '@/lib/dates';
import { getMoodById, MOODS, type SearchResultDTO } from '@/lib/types';

function highlightText(text: string, query: string): React.ReactNode {
  const cleanQuery = query.trim();
  if (!cleanQuery || !text) return text;
  const terms = cleanQuery
    .split(/\s+/)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .filter((t) => t.length >= 2);
  if (terms.length === 0) return text;

  const regex = new RegExp(`(${terms.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        className="rounded bg-accent-soft px-0.5 text-ink font-medium"
      >
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function SearchView() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mood, setMood] = useState('');
  const [tag, setTag] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [results, setResults] = useState<SearchResultDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/stats', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.tags) setAvailableTags(data.tags);
      })
      .catch(() => {});
  }, []);

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (mood) params.set('mood', mood);
      if (tag) params.set('tag', tag);

      const res = await fetch(`/api/search?${params.toString()}`, {
        cache: 'no-store',
      });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed.');
      setResults(data.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search journal.');
    } finally {
      setLoading(false);
    }
  }, [query, from, to, mood, tag, router]);

  useEffect(() => {
    const timer = setTimeout(runSearch, 250);
    return () => clearTimeout(timer);
  }, [runSearch]);

  const activeFilterCount = [from, to, mood, tag].filter(Boolean).length;

  const clearFilters = () => {
    setFrom('');
    setTo('');
    setMood('');
    setTag('');
  };

  return (
    <div className="space-y-5">
      <section>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">
          Memory Recall
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
          Search Journal
        </h1>
      </section>

      {/* Search Bar & Filter Toggle */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Keyword, tag, or date (e.g. 2026-12-26)…"
              className="w-full rounded-2xl border border-border-soft bg-surface py-3 pl-11 pr-10 text-sm text-ink placeholder:text-ink-muted/70 shadow-xs focus:border-accent focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex h-[46px] items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-medium transition-colors ${
              showFilters || activeFilterCount > 0
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-border-soft bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">Filters</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Date Range, Mood & Tag Filters */}
        {showFilters && (
          <div className="space-y-4 rounded-3xl border border-border-soft bg-surface p-4 shadow-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> From date
                </span>
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full rounded-xl border border-border-soft bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> To date
                </span>
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full rounded-xl border border-border-soft bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-ink-muted">Mood</p>
              <div className="flex flex-wrap gap-1.5">
                {MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMood(mood === m.id ? '' : m.id)}
                    className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                      mood === m.id
                        ? 'bg-accent-soft text-ink ring-1 ring-accent/40 font-medium'
                        : 'bg-surface-muted text-ink-muted hover:text-ink'
                    }`}
                  >
                    {m.emoji} {m.label}
                  </button>
                ))}
              </div>
            </div>

            {availableTags.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs text-ink-muted">Tag</p>
                <div className="flex flex-wrap gap-1.5">
                  {availableTags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTag(tag === t ? '' : t)}
                      className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                        tag === t
                          ? 'bg-accent-soft text-accent ring-1 ring-accent/40 font-medium'
                          : 'bg-surface-muted text-ink-muted hover:text-ink'
                      }`}
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-accent hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* Results */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1 text-xs text-ink-muted">
          <span>
            {loading
              ? 'Searching…'
              : `${results.length} ${results.length === 1 ? 'memory' : 'memories'} found`}
          </span>
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />}
        </div>

        {!loading && results.length === 0 && (
          <div className="rounded-3xl border border-border-soft bg-surface px-6 py-12 text-center">
            <p className="font-serif text-lg text-ink">No matching pages found</p>
            <p className="mt-1 text-sm text-ink-muted">
              Try a shorter word fragment, a date like <code>2026-12</code>, or clear your filters.
            </p>
          </div>
        )}

        <div className="space-y-2.5">
          {results.map((item) => {
            const moodObj = getMoodById(item.mood);
            return (
              <Link
                key={item.date}
                href={`/entry/${item.date}`}
                className="flex gap-3.5 rounded-2xl border border-border-soft bg-surface p-4 transition-colors hover:border-accent/40 hover:bg-surface-muted/30"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="font-medium text-ink">{formatShortDate(item.date)}</span>
                    {moodObj && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-ink">
                        {moodObj.emoji} {moodObj.label}
                      </span>
                    )}
                    {query.trim() && (
                      <span className="rounded-full bg-accent-soft/70 px-2 py-0.5 text-[10px] font-medium text-accent">
                        {item.matchType === 'text'
                          ? 'Text match'
                          : item.matchType === 'date'
                          ? 'Date match'
                          : 'Partial match'}
                      </span>
                    )}
                  </div>
                  {item.title && (
                    <h3 className="font-serif text-lg font-medium text-ink truncate">
                      {highlightText(item.title, query)}
                    </h3>
                  )}
                  {item.snippet && (
                    <p className="text-sm text-ink-muted leading-relaxed line-clamp-3">
                      {highlightText(item.snippet, query)}
                    </p>
                  )}
                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {item.tags.slice(0, 5).map((t) => (
                        <span key={t} className="text-[11px] text-accent/90">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {item.thumbnailUrl ? (
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border-soft bg-surface-muted self-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.thumbnailUrl}
                      alt={`Thumbnail for ${item.date}`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {item.imageCount > 1 && (
                      <span className="absolute bottom-1 right-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-white">
                        +{item.imageCount - 1}
                      </span>
                    )}
                  </div>
                ) : item.imageCount > 0 ? (
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-border-soft bg-surface-muted text-ink-muted self-center">
                    <ImageIcon className="h-4 w-4" />
                    <span className="text-[10px] mt-0.5">{item.imageCount}</span>
                  </div>
                ) : null}
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
