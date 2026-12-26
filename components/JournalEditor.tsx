'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heading2,
  Italic,
  List,
  Loader2,
  PenLine,
  Plus,
  Quote,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { formatLongDate, normalizeTag, shiftDateKey } from '@/lib/dates';
import { MOODS, type JournalEntryDTO, type SignedImageDTO } from '@/lib/types';
import { MarkdownPreview } from '@/components/MarkdownPreview';
import { PhotoAttachments } from '@/components/PhotoAttachments';

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

function formatSavedTime(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function JournalEditor({ date }: { date: string }) {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [images, setImages] = useState<SignedImageDTO[]>([]);
  const [viewMode, setViewMode] = useState<'write' | 'preview'>('write');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [existsInDb, setExistsInDb] = useState(false);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(false);
  const [deletingEntry, setDeletingEntry] = useState(false);

  // Load entry for date
  useEffect(() => {
    let active = true;
    hydratedRef.current = false;
    setLoading(true);
    setSaveError(null);
    setConfirmDeleteEntry(false);

    (async () => {
      try {
        const res = await fetch(`/api/entries/${date}`, { cache: 'no-store' });
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load entry.');
        if (!active) return;

        const entry = data.entry as JournalEntryDTO;
        setTitle(entry.title || '');
        setContent(entry.content || '');
        setMood(entry.mood || '');
        setTags(entry.tags || []);
        setImages(entry.images || []);
        setSavedAt(entry.updatedAt);
        setExistsInDb(Boolean(data.exists));
        setSaveState(data.exists ? 'saved' : 'idle');
      } catch (err) {
        if (!active) return;
        setSaveError(err instanceof Error ? err.message : 'Unable to load entry.');
        setSaveState('error');
      } finally {
        if (active) {
          setLoading(false);
          setTimeout(() => {
            hydratedRef.current = true;
          }, 0);
        }
      }
    })();

    return () => {
      active = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [date, router]);

  // Auto-grow textarea nicely
  useEffect(() => {
    const el = textareaRef.current;
    if (!el || viewMode !== 'write') return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(280, el.scrollHeight)}px`;
  }, [content, viewMode, loading]);

  const persistEntry = useCallback(
    async (payload: { title: string; content: string; mood: string; tags: string[] }) => {
      const hasContent =
        payload.title.trim().length > 0 ||
        payload.content.trim().length > 0 ||
        payload.mood.length > 0 ||
        payload.tags.length > 0;

      if (!hasContent && !existsInDb && images.length === 0) {
        setSaveState('idle');
        return;
      }

      setSaveState('saving');
      setSaveError(null);
      try {
        const res = await fetch(`/api/entries/${date}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not save entry.');

        setExistsInDb(true);
        setSavedAt(data.entry?.updatedAt || new Date().toISOString());
        setSaveState('saved');
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : 'Save failed.');
        setSaveState('error');
      }
    },
    [date, existsInDb, images.length, router]
  );

  // Debounced auto-save
  useEffect(() => {
    if (!hydratedRef.current || loading) return;
    setSaveState('dirty');
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      persistEntry({ title, content, mood, tags });
    }, 1200);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [title, content, mood, tags, loading, persistEntry]);

  const handleManualSave = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    persistEntry({ title, content, mood, tags });
  };

  const addTag = (raw: string) => {
    const clean = normalizeTag(raw);
    if (!clean) return;
    if (!tags.includes(clean) && tags.length < 20) {
      setTags((prev) => [...prev, clean]);
    }
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    setTags((prev) => prev.filter((t) => t !== tag));
  };

  const insertMarkdown = (prefix: string, suffix = '', placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next =
      content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 0);
  };

  const handleDeleteEntry = async () => {
    setDeletingEntry(true);
    try {
      const res = await fetch(`/api/entries/${date}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete entry.');
      router.push('/');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to delete entry.');
      setDeletingEntry(false);
    }
  };

  const prevDate = shiftDateKey(date, -1);
  const nextDate = shiftDateKey(date, 1);
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Bar: Back, Prev/Next Day, Save Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-soft bg-surface text-ink-muted transition-colors hover:text-ink hover:bg-surface-muted"
            aria-label="Back to calendar"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-1 rounded-full border border-border-soft bg-surface p-0.5">
            <Link
              href={`/entry/${prevDate}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <span className="px-2 text-xs font-medium text-ink tabular-nums">{date}</span>
            <Link
              href={`/entry/${nextDate}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-xs text-ink-muted flex items-center gap-1.5">
            {saveState === 'saving' && (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                Saving…
              </>
            )}
            {saveState === 'saved' && savedAt && (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Saved {formatSavedTime(savedAt)}
              </>
            )}
            {saveState === 'dirty' && <span>Unsaved changes</span>}
            {saveState === 'error' && <span className="text-danger">Save failed</span>}
          </span>
          <button
            type="button"
            onClick={handleManualSave}
            disabled={saveState === 'saving'}
            className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-medium text-white shadow-xs transition-all hover:opacity-95 active:scale-95 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
      </div>

      {saveError && (
        <div className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {saveError}
        </div>
      )}

      {/* Main Notebook Card */}
      <article className="rounded-3xl border border-border-soft bg-surface p-5 shadow-xs sm:p-7 space-y-5">
        <header className="space-y-3 border-b border-border-soft pb-5">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">
            {formatLongDate(date)}
          </p>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Give today a title… (optional)"
            maxLength={200}
            className="w-full bg-transparent font-serif text-2xl sm:text-3xl font-medium text-ink placeholder:text-ink-muted/50 focus:outline-none"
          />

          {/* Mood selector */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {MOODS.map((m) => {
              const selected = mood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMood(selected ? '' : m.id)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-all ${
                    selected
                      ? 'bg-accent-soft text-ink ring-1 ring-accent/40 font-medium'
                      : 'bg-surface-muted/70 text-ink-muted hover:text-ink hover:bg-surface-muted'
                  }`}
                >
                  <span>{m.emoji}</span>
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Markdown Write / Preview Switch + Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full bg-surface-muted p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('write')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                viewMode === 'write'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <PenLine className="h-3.5 w-3.5" />
              Write
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                viewMode === 'preview'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </button>
          </div>

          {viewMode === 'write' && (
            <div className="flex items-center gap-0.5 text-ink-muted">
              <button
                type="button"
                onClick={() => insertMarkdown('**', '**', 'bold')}
                aria-label="Bold"
                className="rounded-lg p-1.5 hover:bg-surface-muted hover:text-ink"
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown('*', '*', 'italic')}
                aria-label="Italic"
                className="rounded-lg p-1.5 hover:bg-surface-muted hover:text-ink"
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown('## ', '', 'Heading')}
                aria-label="Heading"
                className="rounded-lg p-1.5 hover:bg-surface-muted hover:text-ink"
              >
                <Heading2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown('- ', '', 'list item')}
                aria-label="Bullet list"
                className="rounded-lg p-1.5 hover:bg-surface-muted hover:text-ink"
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown('> ', '', 'quote')}
                aria-label="Quote"
                className="rounded-lg p-1.5 hover:bg-surface-muted hover:text-ink"
              >
                <Quote className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Distraction-Free Writing Area */}
        {viewMode === 'write' ? (
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write freely about your day… Markdown is supported."
            className="min-h-[280px] w-full resize-none bg-transparent font-serif text-[1.08rem] leading-[1.8] text-ink placeholder:text-ink-muted/45 focus:outline-none"
          />
        ) : (
          <div className="min-h-[280px]">
            <MarkdownPreview content={content} />
          </div>
        )}

        {/* Tags & Word Count */}
        <footer className="flex flex-col gap-3 border-t border-border-soft pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5 flex-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 text-xs text-ink"
              >
                <span className="text-accent">#</span>
                {tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  aria-label={`Remove tag ${tag}`}
                  className="ml-0.5 text-ink-muted hover:text-danger"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addTag(tagInput);
              }}
              className="inline-flex items-center gap-1"
            >
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === ',' || e.key === 'Enter') {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
                placeholder="+ add tag"
                className="w-24 bg-transparent px-1 py-1 text-xs text-ink placeholder:text-ink-muted/70 focus:w-32 focus:outline-none transition-all"
              />
              {tagInput.trim() && (
                <button
                  type="submit"
                  aria-label="Add tag"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent-soft text-accent"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </form>
          </div>
          <span className="text-xs text-ink-muted tabular-nums shrink-0">
            {wordCount} {wordCount === 1 ? 'word' : 'words'}
          </span>
        </footer>
      </article>

      {/* Private Cloudinary Photo Attachments */}
      <PhotoAttachments
        date={date}
        images={images}
        onImagesChange={(next) => {
          setImages(next);
          if (next.length > 0) setExistsInDb(true);
        }}
      />

      {/* Delete Entry Control */}
      {existsInDb && (
        <div className="flex justify-end px-1">
          {confirmDeleteEntry ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-danger/30 bg-surface px-3 py-1.5 text-xs">
              <span className="text-ink-muted">Delete this entry & its photos?</span>
              <button
                type="button"
                disabled={deletingEntry}
                onClick={handleDeleteEntry}
                className="rounded-full bg-danger px-3 py-1 font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                {deletingEntry ? 'Deleting…' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteEntry(false)}
                className="px-2 py-1 text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteEntry(true)}
              className="inline-flex items-center gap-1.5 text-xs text-ink-muted transition-colors hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete entry
            </button>
          )}
        </div>
      )}
    </div>
  );
}
