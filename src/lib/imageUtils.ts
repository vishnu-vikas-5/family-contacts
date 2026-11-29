const MAX_AVATAR_DIMENSION = 400;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export function validateAvatarFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type) && !file.type.startsWith('image/')) {
    return 'Please select a JPG, PNG, WebP, or GIF image.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Image must be 5 MB or smaller.';
  }
  return null;
}

/**
 * Resizes and center-crops an image file to a square JPEG blob (up to 400x400)
 * for fast uploads and minimal storage usage. Falls back to the original file
 * if browser canvas APIs are unavailable.
 */
export async function resizeAvatarImage(
  file: File
): Promise<{ blob: Blob; contentType: string; extension: string }> {
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to load image'));
        el.src = objectUrl;
      });

      const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
      const sx = Math.max(0, ((img.naturalWidth || img.width) - minSide) / 2);
      const sy = Math.max(0, ((img.naturalHeight || img.height) - minSide) / 2);
      const targetSize = Math.min(MAX_AVATAR_DIMENSION, minSide || MAX_AVATAR_DIMENSION);

      const canvas = document.createElement('canvas');
      canvas.width = targetSize;
      canvas.height = targetSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');

      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.85)
      );
      if (blob) {
        return { blob, contentType: 'image/jpeg', extension: 'jpg' };
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Fall back to original file below
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  return {
    blob: file,
    contentType: file.type || 'image/jpeg',
    extension: ext,
  };
}
