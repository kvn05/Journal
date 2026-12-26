import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSignedUploadParams, isCloudinaryConfigured } from '@/lib/cloudinary';
import { isValidDateKey } from '@/lib/dates';

/**
 * Protected endpoint generating a short-lived signature for direct browser upload
 * to Cloudinary with type: "authenticated" inside folder journal/YYYY-MM-DD/.
 */
export async function POST(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: 'Cloudinary is not configured. Check your environment variables.' },
      { status: 503 }
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const date = typeof body?.date === 'string' ? body.date.trim() : '';

    if (!isValidDateKey(date)) {
      return NextResponse.json({ error: 'Valid date (YYYY-MM-DD) is required.' }, { status: 400 });
    }

    const signed = createSignedUploadParams(date);
    return NextResponse.json(signed);
  } catch (error) {
    console.error('POST /api/images/sign error:', error);
    return NextResponse.json({ error: 'Failed to sign upload request.' }, { status: 500 });
  }
}
