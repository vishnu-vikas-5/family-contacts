import { describe, expect, it } from 'vitest';
import {
  clampCropOffset,
  computeCropSourceRect,
  getCropBounds,
  validateAvatarFile,
} from '../lib/imageUtils';

describe('imageUtils', () => {
  it('accepts valid image files under 5 MB', () => {
    const validFile = new File(['abc'], 'avatar.jpg', { type: 'image/jpeg' });
    expect(validateAvatarFile(validFile)).toBeNull();
  });

  it('rejects non-image files', () => {
    const pdfFile = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    expect(validateAvatarFile(pdfFile)).toMatch(/JPG, PNG, WebP, or GIF/i);
  });

  it('rejects files over 20 MB', () => {
    const bigFile = new File([new Uint8Array(20 * 1024 * 1024 + 1)], 'huge.png', {
      type: 'image/png',
    });
    expect(validateAvatarFile(bigFile)).toMatch(/20 MB/i);
  });

  it('computes cover crop bounds, clamps pan offsets, and maps source rect accurately', () => {
    // 1000x500 landscape image inside 260x260 frame at zoom 1 -> scale = 260/500 = 0.52, width = 520, maxOffsetX = 130
    const bounds = getCropBounds(1000, 500, 260, 1);
    expect(bounds.renderedHeight).toBeCloseTo(260);
    expect(bounds.renderedWidth).toBeCloseTo(520);
    expect(bounds.maxOffsetX).toBeCloseTo(130);
    expect(bounds.maxOffsetY).toBeCloseTo(0);

    const clamped = clampCropOffset(500, -50, bounds);
    expect(clamped.x).toBeCloseTo(130);
    expect(clamped.y).toBeCloseTo(0);

    // Centered crop on 1000x500 should take middle 500x500 (sx = 250, sy = 0, sw = 500, sh = 500)
    const centerRect = computeCropSourceRect(1000, 500, 260, 1, 0, 0);
    expect(centerRect.sx).toBeCloseTo(250);
    expect(centerRect.sy).toBeCloseTo(0);
    expect(centerRect.sw).toBeCloseTo(500);
    expect(centerRect.sh).toBeCloseTo(500);
  });
});
