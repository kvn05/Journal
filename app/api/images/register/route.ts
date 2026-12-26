import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import {
  getSignedImageUrls,
  isCloudinaryConfigured,
  verifyAuthenticatedAsset,
} from '@/lib/cloudinary';
import { isValidDateKey } from '@/lib/dates';
import { connectToDatabase } from '@/lib/mongodb';
import JournalEntry from '@/models/JournalEntry';
import type { SignedImageDTO } from '@/lib/types';

/**
 * Registers a completed direct Cloudinary upload into the journal entry's MongoDB document.
 * Always verifies the asset directly with Cloudinary first so clients cannot spoof metadata.
 */
export async function POST(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  if (!isCloudinaryConfigured()) {
    return NextResponse.json({ error: 'Cloudinary is not configured.' }, { status: 503 });
  }

  try {
    const body = await request.json().catch(() => null);
    const date = typeof body?.date === 'string' ? body.date.trim() : '';
    const publicId = typeof body?.publicId === 'string' ? body.publicId.trim() : '';

    if (!isValidDateKey(date) || !publicId) {
      return NextResponse.json(
        { error: 'Valid date (YYYY-MM-DD) and publicId are required.' },
        { status: 400 }
      );
    }

    const verified = await verifyAuthenticatedAsset(publicId, date);

    await connectToDatabase();
    // Avoid duplicates if retried
    await JournalEntry.updateOne(
      { date, 'images.publicId': { $ne: verified.publicId } },
      {
        $push: { images: verified },
        $setOnInsert: { date, title: '', content: '', mood: '', tags: [] },
      },
      { upsert: true }
    ).catch(async (err) => {
      // Handle race condition when entry already exists with same publicId (duplicate key on upsert)
      if (err && typeof err === 'object' && 'code' in err && err.code === 11000) {
        return;
      }
      throw err;
    });

    const { thumbnailUrl, fullUrl } = getSignedImageUrls(verified.publicId);
    const imageDto: SignedImageDTO = {
      publicId: verified.publicId,
      folder: verified.folder,
      format: verified.format,
      width: verified.width,
      height: verified.height,
      createdAt: verified.createdAt.toISOString(),
      thumbnailUrl,
      fullUrl,
    };

    return NextResponse.json({ image: imageDto }, { status: 201 });
  } catch (error) {
    console.error('POST /api/images/register error:', error);
    return NextResponse.json(
      { error: 'Failed to verify and attach uploaded photo.' },
      { status: 500 }
    );
  }
}
