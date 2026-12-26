'use client';

export interface CompressedImage {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
}

const MAX_DIMENSION = 1600;
const QUALITY = 0.8;

/**
 * Compresses an image client-side (max 1600px longest side, quality ~0.8)
 * before uploading to Cloudinary to save storage and bandwidth credits.
 */
export async function compressImageForUpload(file: File): Promise<CompressedImage> {
  // Small already-compressed files can skip resizing if dimensions are small,
  // but running through canvas also strips unnecessary EXIF metadata for privacy.
  const img = await loadImage(file);
  const { width, height } = calculateDimensions(img.naturalWidth, img.naturalHeight, MAX_DIMENSION);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available in this browser.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to compress image.'));
      },
      'image/jpeg',
      QUALITY
    );
  });

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
  return {
    blob,
    filename: `${baseName}.jpg`,
    width,
    height,
  };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to read image file.'));
    };
    img.src = objectUrl;
  });
}

function calculateDimensions(srcW: number, srcH: number, maxDim: number) {
  if (srcW <= maxDim && srcH <= maxDim) {
    return { width: srcW, height: srcH };
  }
  if (srcW >= srcH) {
    return {
      width: maxDim,
      height: Math.max(1, Math.round((srcH * maxDim) / srcW)),
    };
  }
  return {
    width: Math.max(1, Math.round((srcW * maxDim) / srcH)),
    height: maxDim,
  };
}
