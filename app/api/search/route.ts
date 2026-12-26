import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { getSignedImageUrls, isCloudinaryConfigured } from '@/lib/cloudinary';
import { buildSnippet, isValidDateKey, normalizeTag } from '@/lib/dates';
import { connectToDatabase } from '@/lib/mongodb';
import JournalEntry from '@/models/JournalEntry';
import type { SearchResultDTO } from '@/lib/types';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildContextSnippet(text: string, query: string, maxLength = 150): string {
  const plain = text.replace(/[#>*_`~[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!plain) return '';
  if (!query) return buildSnippet(plain, maxLength);

  const lowerPlain = plain.toLowerCase();
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  let matchIndex = -1;
  for (const term of terms) {
    const idx = lowerPlain.indexOf(term);
    if (idx !== -1) {
      matchIndex = idx;
      break;
    }
  }

  if (matchIndex === -1) return buildSnippet(plain, maxLength);

  const half = Math.floor(maxLength / 2);
  const start = Math.max(0, matchIndex - Math.floor(half * 0.6));
  const end = Math.min(plain.length, start + maxLength);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < plain.length ? '…' : '';
  return `${prefix}${plain.slice(start, end).trim()}${suffix}`;
}

export async function GET(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    const from = (searchParams.get('from') || '').trim();
    const to = (searchParams.get('to') || '').trim();
    const mood = (searchParams.get('mood') || '').trim();
    const tagRaw = (searchParams.get('tag') || '').trim();
    const tag = tagRaw ? normalizeTag(tagRaw) : '';

    const baseFilter: Record<string, unknown> = {};
    const dateFilter: Record<string, string> = {};
    if (from && isValidDateKey(from)) dateFilter.$gte = from;
    if (to && isValidDateKey(to)) dateFilter.$lte = to;
    if (Object.keys(dateFilter).length > 0) baseFilter.date = dateFilter;
    if (mood) baseFilter.mood = mood;
    if (tag) baseFilter.tags = tag;

    const seen = new Set<string>();
    const results: SearchResultDTO[] = [];
    const cloudinaryReady = isCloudinaryConfigured();

    const toResult = (
      doc: {
        date: string;
        title?: string;
        content?: string;
        mood?: string;
        tags?: string[];
        images?: Array<{ publicId: string }>;
        updatedAt?: Date;
      },
      matchType: 'text' | 'partial' | 'date'
    ): SearchResultDTO => {
      const firstImage = doc.images && doc.images.length > 0 ? doc.images[0] : null;
      return {
        date: doc.date,
        title: doc.title || '',
        mood: doc.mood || '',
        tags: doc.tags || [],
        snippet: buildContextSnippet(doc.content || '', q),
        imageCount: doc.images ? doc.images.length : 0,
        thumbnailUrl:
          firstImage && cloudinaryReady
            ? getSignedImageUrls(firstImage.publicId).thumbnailUrl
            : null,
        matchType,
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : '',
      };
    };

    const projection = 'date title content mood tags images updatedAt';

    if (!q) {
      const docs = await JournalEntry.find(baseFilter)
        .sort({ date: -1 })
        .limit(50)
        .select(projection)
        .lean();
      return NextResponse.json({
        results: docs.map((d) => toResult(d, 'date')),
      });
    }

    // 1. Direct date lookup when query looks like YYYY-MM-DD or YYYY-MM
    if (/^\d{4}(-\d{2}(-\d{2})?)?$/.test(q)) {
      const dateMatches = await JournalEntry.find({
        ...baseFilter,
        date: {
          ...(typeof baseFilter.date === 'object' ? (baseFilter.date as object) : {}),
          $regex: `^${escapeRegex(q)}`,
        },
      })
        .sort({ date: -1 })
        .limit(30)
        .select(projection)
        .lean();

      for (const doc of dateMatches) {
        if (!seen.has(doc.date)) {
          seen.add(doc.date);
          results.push(toResult(doc, 'date'));
        }
      }
    }

    // 2. MongoDB compound text index search (title, content, tags)
    try {
      const textDocs = await JournalEntry.find({
        ...baseFilter,
        $text: { $search: q },
      })
        .select(`${projection} score`)
        .sort({ score: { $meta: 'textScore' }, date: -1 })
        .limit(30)
        .lean();

      for (const doc of textDocs) {
        if (!seen.has(doc.date)) {
          seen.add(doc.date);
          results.push(toResult(doc, 'text'));
        }
      }
    } catch {
      // Fallback gracefully if text index isn't built yet on a fresh DB
    }

    // 3. Partial / fuzzy regex fallback so vague fragments still match
    if (results.length < 30) {
      const escaped = escapeRegex(q);
      const regex = new RegExp(escaped, 'i');
      const regexDocs = await JournalEntry.find({
        ...baseFilter,
        $or: [{ title: regex }, { content: regex }, { tags: regex }],
      })
        .sort({ date: -1 })
        .limit(40)
        .select(projection)
        .lean();

      for (const doc of regexDocs) {
        if (!seen.has(doc.date)) {
          seen.add(doc.date);
          results.push(toResult(doc, 'partial'));
        }
        if (results.length >= 40) break;
      }
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error('GET /api/search error:', error);
    return NextResponse.json({ error: 'Search failed.' }, { status: 500 });
  }
}
