import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { buildSnippet, getMonthRange, isValidMonthKey } from '@/lib/dates';
import { connectToDatabase } from '@/lib/mongodb';
import JournalEntry from '@/models/JournalEntry';
import type { CalendarDaySummary } from '@/lib/types';

export async function GET(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const month = searchParams.get('month');
    const recentParam = searchParams.get('recent');

    if (recentParam === '1') {
      const limit = Math.min(Math.max(Number(searchParams.get('limit') || 6), 1), 20);
      const docs = await JournalEntry.find({})
        .sort({ date: -1 })
        .limit(limit)
        .select('date title mood tags content images updatedAt')
        .lean();

      const entries: CalendarDaySummary[] = docs.map((doc) => ({
        date: doc.date,
        title: doc.title || '',
        mood: doc.mood || '',
        tags: doc.tags || [],
        snippet: buildSnippet(doc.content || '', 110),
        imageCount: Array.isArray(doc.images) ? doc.images.length : 0,
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : '',
      }));

      return NextResponse.json({ entries });
    }

    if (!month || !isValidMonthKey(month)) {
      return NextResponse.json(
        { error: 'Query parameter "month" must be in YYYY-MM format.' },
        { status: 400 }
      );
    }

    const { start, end } = getMonthRange(month);
    const docs = await JournalEntry.find({
      date: { $gte: start, $lte: end },
    })
      .sort({ date: -1 })
      .select('date title mood tags content images updatedAt')
      .lean();

    const entries: CalendarDaySummary[] = docs.map((doc) => ({
      date: doc.date,
      title: doc.title || '',
      mood: doc.mood || '',
      tags: doc.tags || [],
      snippet: buildSnippet(doc.content || '', 110),
      imageCount: Array.isArray(doc.images) ? doc.images.length : 0,
      updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : '',
    }));

    return NextResponse.json({ month, entries });
  } catch (error) {
    console.error('GET /api/entries error:', error);
    return NextResponse.json({ error: 'Failed to load journal entries.' }, { status: 500 });
  }
}
