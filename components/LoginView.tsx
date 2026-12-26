'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react';

export function LoginView() {
  const router = useRouter();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Enter your PIN to unlock your journal.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Incorrect PIN.');
      }
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock journal.');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-dvh flex items-center justify-center bg-paper px-4 py-12">
      <div className="w-full max-w-sm rounded-3xl border border-border-soft bg-surface p-7 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-paper shadow-xs">
            <span className="font-serif text-2xl font-medium">F</span>
          </div>
          <h1 className="mt-4 font-serif text-3xl font-medium tracking-tight text-ink">
            Folio
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Your private daily journal. Enter your PIN to open today&apos;s page.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type={showPin ? 'text' : 'password'}
              inputMode="text"
              autoComplete="current-password"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN or passphrase"
              className="w-full rounded-2xl border border-border-soft bg-paper py-3.5 pl-11 pr-11 text-sm text-ink placeholder:text-ink-muted/60 focus:border-accent focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
            >
              {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-xs text-danger text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-3.5 text-sm font-medium text-white shadow-xs transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Unlocking…
              </>
            ) : (
              'Unlock Journal'
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] text-ink-muted">
          Single-user encrypted session · Private authenticated photos
        </p>
      </div>
    </main>
  );
}
