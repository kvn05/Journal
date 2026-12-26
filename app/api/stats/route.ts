import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { shiftDateKey } from '@/lib/dates';
import { connectToDatabase } from '@/lib/mongodb';
import JournalEntry from '@/models/JournalEntry';
import type { JournalStatsDTO } from '@/lib/types';

export async function GET(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const todayParam = searchParams.get('today');

    const [agg, dates] = await Promise.all([
      JournalEntry.aggregate([
        {
          $project: {
            imageCount: { $size: { $ifNull: ['$images', []] } },
            tags: { $ifNull: ['$tags', []] },
          },
        },
        {
          $group: {
            _id: null,
            totalEntries: { $sum: 1 },
            totalPhotos: { $sum: '$imageCount' },
            allTags: { $push: '$tags' },
          },
        },
      ]),
      JournalEntry.find({}).sort({ date: -1 }).select('date').lean(),
    ]);

    const summary = agg[0];
    const tagSet = new Set<string>();
    if (summary?.allTags) {
      for (const arr of summary.allTags as string[][]) {
        for (const t of arr) tagSet.add(t);
      }
    }

    const dateList = dates.map((d) => d.date);
    const dateSet = new Set(dateList);
    let currentStreak = 0;

    const anchor = todayParam && /^\d{4}-\d{2}-\d{2}$/.test(todayParam)
      ? todayParam
      : dateList[0] || '';

    if (anchor) {
      let cursor = dateSet.has(anchor) ? anchor : shiftDateKey(anchor, -1);
      while (dateSet.has(cursor)) {
        currentStreak += 1;
        cursor = shiftDateKey(cursor, -1);
      }
    }

    const stats: JournalStatsDTO = {
      totalEntries: summary?.totalEntries || 0,
      totalPhotos: summary?.totalPhotos || 0,
      totalTags: tagSet.size,
      currentStreak,
      firstEntryDate: dateList.length > 0 ? dateList[dateList.length - 1] : null,
      lastEntryDate: dateList.length > 0 ? dateList[0] : null,
    };

    return NextResponse.json({ stats, tags: Array.from(tagSet).sort() });
  } catch (error) {
    console.error('GET /api/stats error:', error);
    return NextResponse.json({ error: 'Failed to load stats.' }, { status: 500 });
  }
}
