import { NextResponse } from 'next/server';
import { isAuthConfigured, isAuthenticated } from '@/lib/auth';
import { isCloudinaryConfigured } from '@/lib/cloudinary';
import { isMongoConfigured } from '@/lib/mongodb';

export async function GET() {
  const authenticated = isAuthConfigured() ? await isAuthenticated() : false;
  return NextResponse.json({
    authenticated,
    configured: {
      auth: isAuthConfigured(),
      mongodb: isMongoConfigured(),
      cloudinary: isCloudinaryConfigured(),
    },
  });
}
