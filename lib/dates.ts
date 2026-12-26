import { format, parseISO, isValid, addDays, subDays, startOfMonth, endOfMonth } from 'date-fns';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

/**
 * Returns today's date in the caller's LOCAL timezone as YYYY-MM-DD.
 * Avoids UTC midnight shift bugs when journaling late at night.
 */
export function getLocalToday(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidDateKey(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const parsed = parseISO(value);
  if (!isValid(parsed)) return false;
  return format(parsed, 'yyyy-MM-dd') === value;
}

export function isValidMonthKey(value: string): boolean {
  if (!MONTH_RE.test(value)) return false;
  const [, monthStr] = value.split('-');
  const month = Number(monthStr);
  return month >= 1 && month <= 12;
}

export function getMonthRange(monthKey: string): { start: string; end: string } {
  const base = parseISO(`${monthKey}-01`);
  return {
    start: format(startOfMonth(base), 'yyyy-MM-dd'),
    end: format(endOfMonth(base), 'yyyy-MM-dd'),
  };
}

export function formatLongDate(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  return format(parseISO(dateKey), 'EEEE, MMMM d, yyyy');
}

export function formatShortDate(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  return format(parseISO(dateKey), 'MMM d, yyyy');
}

export function formatMonthHeading(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  return format(parseISO(`${monthKey}-01`), 'MMMM yyyy');
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const base = parseISO(dateKey);
  return format(deltaDays >= 0 ? addDays(base, deltaDays) : subDays(base, Math.abs(deltaDays)), 'yyyy-MM-dd');
}

export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 32);
}

export function normalizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    if (typeof raw !== 'string') continue;
    const clean = normalizeTag(raw);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result.slice(0, 20);
}

export function buildSnippet(text: string, maxLength = 140): string {
  const cleaned = text
    .replace(/[#>*_`~[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength).trimEnd()}…`;
}
