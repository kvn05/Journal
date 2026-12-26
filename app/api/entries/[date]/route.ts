import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { attachSignedUrls, deleteAuthenticatedImage, isCloudinaryConfigured } from '@/lib/cloudinary';
import { isValidDateKey, normalizeTags } from '@/lib/dates';
import { connectToDatabase } from '@/lib/mongodb';
import JournalEntry from '@/models/JournalEntry';
import type { JournalEntryDTO } from '@/lib/types';

function serializeEntry(doc: {
  date: string;
  title?: string;
  content?: string;
  mood?: string;
  tags?: string[];
  images?: Array<{
    publicId: string;
    folder: string;
    format: string;
    width: number;
    height: number;
    createdAt: Date;
  }>;
  createdAt?: Date;
  updatedAt?: Date;
}): JournalEntryDTO {
  return {
    date: doc.date,
    title: doc.title || '',
    content: doc.content || '',
    mood: doc.mood || '',
    tags: doc.tags || [],
    images: attachSignedUrls(doc.images || []),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ date: string }> }
) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const { date } = await context.params;
  if (!isValidDateKey(date)) {
    return NextResponse.json({ error: 'Invalid date. Use YYYY-MM-DD.' }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const doc = await JournalEntry.findOne({ date }).lean();

    if (!doc) {
      const empty: JournalEntryDTO = {
        date,
        title: '',
        content: '',
        mood: '',
        tags: [],
        images: [],
        createdAt: null,
        updatedAt: null,
      };
      return NextResponse.json({ entry: empty, exists: false });
    }

    return NextResponse.json({ entry: serializeEntry(doc), exists: true });
  } catch (error) {
    console.error(`GET /api/entries/${date} error:`, error);
    return NextResponse.json({ error: 'Failed to load entry.' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ date: string }> }
) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const { date } = await context.params;
  if (!isValidDateKey(date)) {
    return NextResponse.json({ error: 'Invalid date. Use YYYY-MM-DD.' }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
    }

    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
    const content = typeof body.content === 'string' ? body.content.slice(0, 100000) : '';
    const mood = typeof body.mood === 'string' ? body.mood.trim().slice(0, 40) : '';
    const tags = normalizeTags(body.tags);

    await connectToDatabase();
    const updated = await JournalEntry.findOneAndUpdate(
      { date },
      {
        $set: { title, content, mood, tags },
        $setOnInsert: { date, images: [] },
      },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    return NextResponse.json({ entry: serializeEntry(updated) });
  } catch (error) {
    console.error(`PUT /api/entries/${date} error:`, error);
    return NextResponse.json({ error: 'Failed to save entry.' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ date: string }> }
) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const { date } = await context.params;
  if (!isValidDateKey(date)) {
    return NextResponse.json({ error: 'Invalid date. Use YYYY-MM-DD.' }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const entry = await JournalEntry.findOne({ date });
    if (!entry) {
      return NextResponse.json({ ok: true });
    }

    // Delete any attached Cloudinary authenticated images first
    if (isCloudinaryConfigured() && entry.images.length > 0) {
      await Promise.allSettled(
        entry.images.map((img) => deleteAuthenticatedImage(img.publicId))
      );
    }

    await JournalEntry.deleteOne({ date });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`DELETE /api/entries/${date} error:`, error);
    return NextResponse.json({ error: 'Failed to delete entry.' }, { status: 500 });
  }
}
