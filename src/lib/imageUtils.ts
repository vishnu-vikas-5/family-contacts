const MAX_AVATAR_DIMENSION = 600;
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export function validateAvatarFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type) && !file.type.startsWith('image/')) {
    return 'Please select a JPG, PNG, WebP, or GIF image.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Image must be 20 MB or smaller.';
  }
  return null;
}

export interface CropBounds {
  maxOffsetX: number;
  maxOffsetY: number;
  renderedWidth: number;
  renderedHeight: number;
  totalScale: number;
}

/**
 * Computes rendered dimensions and pan boundaries for cover-fitting an image
 * inside a square crop frame of side `frameSize`.
 */
export function getCropBounds(
  naturalWidth: number,
  naturalHeight: number,
  frameSize: number,
  zoom: number
): CropBounds {
  const safeW = Math.max(1, naturalWidth);
  const safeH = Math.max(1, naturalHeight);
  const baseScale = Math.max(frameSize / safeW, frameSize / safeH);
  const totalScale = baseScale * Math.max(1, zoom);
  const renderedWidth = safeW * totalScale;
  const renderedHeight = safeH * totalScale;

  return {
    maxOffsetX: Math.max(0, (renderedWidth - frameSize) / 2),
    maxOffsetY: Math.max(0, (renderedHeight - frameSize) / 2),
    renderedWidth,
    renderedHeight,
    totalScale,
  };
}

/**
 * Clamps pan offsets so the image always covers the entire crop frame.
 */
export function clampCropOffset(
  offsetX: number,
  offsetY: number,
  bounds: CropBounds
): { x: number; y: number } {
  return {
    x: Math.min(bounds.maxOffsetX, Math.max(-bounds.maxOffsetX, offsetX)),
    y: Math.min(bounds.maxOffsetY, Math.max(-bounds.maxOffsetY, offsetY)),
  };
}

/**
 * Computes source rectangle in natural image pixel coordinates corresponding
 * to the square crop frame.
 */
export function computeCropSourceRect(
  naturalWidth: number,
  naturalHeight: number,
  frameSize: number,
  zoom: number,
  offsetX: number,
  offsetY: number
): { sx: number; sy: number; sw: number; sh: number } {
  const bounds = getCropBounds(naturalWidth, naturalHeight, frameSize, zoom);
  const clamped = clampCropOffset(offsetX, offsetY, bounds);

  const left = (frameSize - bounds.renderedWidth) / 2 + clamped.x;
  const top = (frameSize - bounds.renderedHeight) / 2 + clamped.y;

  return {
    sx: Math.max(0, -left / bounds.totalScale),
    sy: Math.max(0, -top / bounds.totalScale),
    sw: frameSize / bounds.totalScale,
    sh: frameSize / bounds.totalScale,
  };
}

/**
 * Exports the cropped square region from a loaded HTMLImageElement into a JPEG File.
 */
export async function exportCroppedImageFile(
  image: HTMLImageElement,
  frameSize: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
  outputSize = MAX_AVATAR_DIMENSION
): Promise<File> {
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  const { sx, sy, sw, sh } = computeCropSourceRect(
    naturalWidth,
    naturalHeight,
    frameSize,
    zoom,
    offsetX,
    offsetY
  );

  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, outputSize, outputSize);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.88)
  );
  if (!blob) {
    throw new Error('Could not export cropped image.');
  }

  return new File([blob], 'contact-avatar.jpg', { type: 'image/jpeg' });
}

/**
 * Resizes and center-crops an image file to a square JPEG blob (up to 600x600)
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
        canvas.toBlob(resolve, 'image/jpeg', 0.88)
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
