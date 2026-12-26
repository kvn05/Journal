import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { deleteAuthenticatedImage, isCloudinaryConfigured } from '@/lib/cloudinary';
import { isValidDateKey } from '@/lib/dates';
import { connectToDatabase } from '@/lib/mongodb';
import JournalEntry from '@/models/JournalEntry';

/**
 * Deletes an attached photo from BOTH Cloudinary (authenticated + invalidate)
 * and the MongoDB JournalEntry document.
 */
export async function DELETE(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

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

    await connectToDatabase();
    const entry = await JournalEntry.findOne({ date }).select('images').lean();
    if (!entry) {
      return NextResponse.json({ error: 'Journal entry not found.' }, { status: 404 });
    }

    const ownsImage = (entry.images || []).some((img) => img.publicId === publicId);
    if (!ownsImage) {
      return NextResponse.json(
        { error: 'Photo is not attached to this journal entry.' },
        { status: 404 }
      );
    }

    if (isCloudinaryConfigured()) {
      await deleteAuthenticatedImage(publicId);
    }

    await JournalEntry.updateOne(
      { date },
      { $pull: { images: { publicId } } }
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/images error:', error);
    return NextResponse.json({ error: 'Failed to delete photo.' }, { status: 500 });
  }
}
