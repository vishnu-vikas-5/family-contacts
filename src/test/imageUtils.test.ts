import { describe, expect, it } from 'vitest';
import { validateAvatarFile } from '../lib/imageUtils';

describe('imageUtils', () => {
  it('accepts valid image files under 5 MB', () => {
    const validFile = new File(['abc'], 'avatar.jpg', { type: 'image/jpeg' });
    expect(validateAvatarFile(validFile)).toBeNull();
  });

  it('rejects non-image files', () => {
    const pdfFile = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    expect(validateAvatarFile(pdfFile)).toMatch(/JPG, PNG, WebP, or GIF/i);
  });

  it('rejects files over 5 MB', () => {
    const bigFile = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.png', {
      type: 'image/png',
    });
    expect(validateAvatarFile(bigFile)).toMatch(/5 MB/i);
  });
});
