import { v2 as cloudinary } from 'cloudinary';
import type { IJournalImage } from '@/models/JournalEntry';
import type { SignedImageDTO } from '@/lib/types';

let configured = false;

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function ensureCloudinaryConfig(): { cloudName: string; apiKey: string; apiSecret: string } {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'Missing Cloudinary configuration. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }

  if (!configured) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
    configured = true;
  }

  return { cloudName, apiKey, apiSecret };
}

export function getJournalFolder(date: string): string {
  return `journal/${date}`;
}

/**
 * Generates a cryptographic signature for direct browser upload to Cloudinary.
 * CLOUDINARY_API_SECRET never leaves the server.
 */
export function createSignedUploadParams(date: string) {
  const { cloudName, apiKey, apiSecret } = ensureCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = getJournalFolder(date);

  const paramsToSign = {
    folder,
    timestamp,
    type: 'authenticated',
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    folder,
    type: 'authenticated' as const,
    resourceType: 'image' as const,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}

/**
 * Verifies an uploaded image actually exists as an authenticated asset inside
 * the expected date folder, preventing forged publicId/metadata registration.
 */
export async function verifyAuthenticatedAsset(publicId: string, expectedDate: string) {
  ensureCloudinaryConfig();
  const expectedPrefix = `${getJournalFolder(expectedDate)}/`;
  if (!publicId.startsWith(expectedPrefix)) {
    throw new Error('Image publicId does not match the target journal date folder.');
  }

  const resource = await cloudinary.api.resource(publicId, {
    type: 'authenticated',
    resource_type: 'image',
  });

  return {
    publicId: String(resource.public_id),
    folder: getJournalFolder(expectedDate),
    format: String(resource.format || 'jpg'),
    width: Number(resource.width || 0),
    height: Number(resource.height || 0),
    createdAt: resource.created_at ? new Date(resource.created_at) : new Date(),
  };
}

/**
 * Generates fixed signed delivery URLs (one thumbnail size + one full view size)
 * to keep Cloudinary transformation credits low while keeping photos private.
 */
export function getSignedImageUrls(publicId: string): {
  thumbnailUrl: string;
  fullUrl: string;
} {
  ensureCloudinaryConfig();

  const thumbnailUrl = cloudinary.url(publicId, {
    type: 'authenticated',
    resource_type: 'image',
    sign_url: true,
    secure: true,
    transformation: [
      { width: 400, height: 400, crop: 'fill', gravity: 'auto' },
      { quality: 'auto', fetch_format: 'auto' },
    ],
  });

  const fullUrl = cloudinary.url(publicId, {
    type: 'authenticated',
    resource_type: 'image',
    sign_url: true,
    secure: true,
    transformation: [
      { width: 1600, crop: 'limit' },
      { quality: 'auto', fetch_format: 'auto' },
    ],
  });

  return { thumbnailUrl, fullUrl };
}

export function attachSignedUrls(images: IJournalImage[]): SignedImageDTO[] {
  if (!images || images.length === 0) return [];
  if (!isCloudinaryConfigured()) {
    return images.map((img) => ({
      publicId: img.publicId,
      folder: img.folder,
      format: img.format,
      width: img.width,
      height: img.height,
      createdAt:
        img.createdAt instanceof Date ? img.createdAt.toISOString() : String(img.createdAt),
      thumbnailUrl: '',
      fullUrl: '',
    }));
  }

  return images.map((img) => {
    const { thumbnailUrl, fullUrl } = getSignedImageUrls(img.publicId);
    return {
      publicId: img.publicId,
      folder: img.folder,
      format: img.format,
      width: img.width,
      height: img.height,
      createdAt:
        img.createdAt instanceof Date ? img.createdAt.toISOString() : String(img.createdAt),
      thumbnailUrl,
      fullUrl,
    };
  });
}

/**
 * Permanently removes an authenticated image from Cloudinary and invalidates CDN caches.
 */
export async function deleteAuthenticatedImage(publicId: string): Promise<void> {
  ensureCloudinaryConfig();
  if (!publicId.startsWith('journal/')) {
    throw new Error('Refusing to delete asset outside journal/ namespace.');
  }

  await cloudinary.uploader.destroy(publicId, {
    type: 'authenticated',
    resource_type: 'image',
    invalidate: true,
  });
}
