'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Lock,
  Trash2,
  X,
} from 'lucide-react';
import { compressImageForUpload } from '@/lib/image-compress';
import type { SignedImageDTO } from '@/lib/types';

interface PhotoAttachmentsProps {
  date: string;
  images: SignedImageDTO[];
  onImagesChange: (images: SignedImageDTO[]) => void;
}

export function PhotoAttachments({ date, images, onImagesChange }: PhotoAttachmentsProps) {
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((idx) => (idx === null ? null : (idx + 1) % images.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((idx) =>
          idx === null ? null : (idx - 1 + images.length) % images.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, images.length]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setError('Please select image files only.');
      return;
    }

    setError(null);
    setUploadingCount(files.length);

    let currentImages = [...images];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadStatus(`Compressing & uploading ${i + 1} of ${files.length}…`);

        // 1. Compress client-side (max 1600px, quality ~0.8) to save Cloudinary credits
        const compressed = await compressImageForUpload(file);

        // 2. Ask backend for a short-lived upload signature (type: "authenticated")
        const signRes = await fetch('/api/images/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date }),
        });
        const signData = await signRes.json();
        if (!signRes.ok) {
          throw new Error(signData.error || 'Could not authorize photo upload.');
        }

        // 3. Direct browser upload to Cloudinary (API secret never leaves server)
        const formData = new FormData();
        formData.append('file', compressed.blob, compressed.filename);
        formData.append('api_key', signData.apiKey);
        formData.append('timestamp', String(signData.timestamp));
        formData.append('folder', signData.folder);
        formData.append('type', signData.type);
        formData.append('signature', signData.signature);

        const uploadRes = await fetch(signData.uploadUrl, {
          method: 'POST',
          body: formData,
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok || !uploadData.public_id) {
          throw new Error(uploadData?.error?.message || 'Cloudinary upload failed.');
        }

        // 4. Register & verify asset in MongoDB, receiving fresh signed delivery URLs
        const regRes = await fetch('/api/images/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date, publicId: uploadData.public_id }),
        });
        const regData = await regRes.json();
        if (!regRes.ok || !regData.image) {
          throw new Error(regData.error || 'Uploaded photo could not be attached to entry.');
        }

        currentImages = [...currentImages, regData.image as SignedImageDTO];
        onImagesChange(currentImages);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingCount(0);
      setUploadStatus(null);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const handleDelete = async (publicId: string) => {
    setDeletingId(publicId);
    setError(null);
    try {
      const res = await fetch('/api/images', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, publicId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete photo.');

      const next = images.filter((img) => img.publicId !== publicId);
      onImagesChange(next);
      setConfirmDeleteId(null);
      if (lightboxIndex !== null) {
        if (next.length === 0) setLightboxIndex(null);
        else setLightboxIndex(Math.min(lightboxIndex, next.length - 1));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete photo.');
    } finally {
      setDeletingId(null);
    }
  };

  const activeImage = lightboxIndex !== null ? images[lightboxIndex] : null;

  return (
    <section className="space-y-3 rounded-3xl border border-border-soft bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium text-ink">Private Photos</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-ink-muted">
            <Lock className="h-3 w-3" />
            Signed
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />

          <button
            type="button"
            disabled={uploadingCount > 0}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5" />
            Camera
          </button>
          <button
            type="button"
            disabled={uploadingCount > 0}
            onClick={() => galleryInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Add Photo
          </button>
        </div>
      </div>

      {uploadStatus && (
        <div className="flex items-center gap-2 rounded-2xl bg-surface-muted px-3.5 py-2.5 text-xs text-ink-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
          <span>{uploadStatus}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-xs text-danger">
          {error}
        </div>
      )}

      {images.length === 0 && !uploadStatus ? (
        <p className="text-xs text-ink-muted py-2">
          Photos are compressed in your browser, stored in <code className="text-[11px]">journal/{date}/</code>, and served only with signed private URLs.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5">
          {images.map((img, idx) => (
            <button
              key={img.publicId}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className="group relative aspect-square overflow-hidden rounded-2xl border border-border-soft bg-surface-muted focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {img.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={img.thumbnailUrl}
                  alt={`Journal attachment ${idx + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[11px] text-ink-muted">
                  Unavailable
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Full-screen Lightbox Viewer */}
      {activeImage && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
        >
          <div className="flex items-center justify-between px-4 py-3 pt-safe">
            <span className="text-xs text-white/70 tabular-nums">
              {lightboxIndex + 1} / {images.length} · {activeImage.width}×{activeImage.height}
            </span>
            <div className="flex items-center gap-2">
              {confirmDeleteId === activeImage.publicId ? (
                <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-1">
                  <span className="text-xs text-white/90 pl-1">Delete?</span>
                  <button
                    type="button"
                    disabled={deletingId === activeImage.publicId}
                    onClick={() => handleDelete(activeImage.publicId)}
                    className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50"
                  >
                    {deletingId === activeImage.publicId ? 'Deleting…' : 'Yes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="rounded-full px-2 py-1 text-xs text-white/70 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeImage.publicId)}
                  aria-label="Delete photo"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/85 hover:bg-red-600/80 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setLightboxIndex(null);
                  setConfirmDeleteId(null);
                }}
                aria-label="Close viewer"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="relative flex flex-1 items-center justify-center px-4 pb-8 overflow-hidden">
            {images.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex - 1 + images.length) % images.length)
                }
                aria-label="Previous photo"
                className="absolute left-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeImage.fullUrl || activeImage.thumbnailUrl}
              alt="Full size private journal photo"
              className="max-h-full max-w-full rounded-xl object-contain"
            />

            {images.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % images.length)}
                aria-label="Next photo"
                className="absolute right-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
