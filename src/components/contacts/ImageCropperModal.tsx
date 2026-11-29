import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Check, Loader2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  clampCropOffset,
  exportCroppedImageFile,
  getCropBounds,
} from '../../lib/imageUtils';
import { ModalDialog } from '../ui/ModalDialog';

interface ImageCropperModalProps {
  file: File | null;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

const FRAME_SIZE = 260;

export function ImageCropperModal({ file, onCancel, onConfirm }: ImageCropperModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(
    null
  );
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isExporting, setIsExporting] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    if (!file) {
      setImageUrl(null);
      setNaturalSize(null);
      return;
    }

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setNaturalSize(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setIsExporting(false);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const bounds = naturalSize
    ? getCropBounds(naturalSize.width, naturalSize.height, FRAME_SIZE, zoom)
    : null;

  const handleZoomChange = (nextZoom: number) => {
    const clampedZoom = Math.min(3, Math.max(1, nextZoom));
    setZoom(clampedZoom);
    if (naturalSize) {
      const nextBounds = getCropBounds(
        naturalSize.width,
        naturalSize.height,
        FRAME_SIZE,
        clampedZoom
      );
      setOffset((prev) => clampCropOffset(prev.x, prev.y, nextBounds));
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!bounds) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !bounds) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setOffset(clampCropOffset(drag.originX + dx, drag.originY + dy, bounds));
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleApply = async () => {
    if (!imgRef.current || isExporting) return;
    setIsExporting(true);
    try {
      const cropped = await exportCroppedImageFile(
        imgRef.current,
        FRAME_SIZE,
        zoom,
        offset.x,
        offset.y
      );
      onConfirm(cropped);
    } catch {
      if (file) onConfirm(file);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <ModalDialog
      open={Boolean(file)}
      onClose={onCancel}
      title="Crop Profile Picture"
      description="Drag to reposition and use the slider to zoom in or out."
      maxWidthClass="max-w-md"
      lightDismiss={!isExporting}
    >
      {imageUrl && (
        <div className="flex flex-col items-center gap-5">
          <div
            role="application"
            aria-label="Image crop area. Drag to reposition."
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: FRAME_SIZE, height: FRAME_SIZE }}
            className="relative touch-none select-none overflow-hidden rounded-2xl border-2 border-brand-primary bg-slate-900/5 shadow-inner cursor-grab active:cursor-grabbing"
          >
            <img
              ref={imgRef}
              src={imageUrl}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNaturalSize({
                  width: el.naturalWidth || el.width,
                  height: el.naturalHeight || el.height,
                });
              }}
              style={
                bounds
                  ? {
                      width: bounds.renderedWidth,
                      height: bounds.renderedHeight,
                      maxWidth: 'none',
                      maxHeight: 'none',
                      transform: `translate(${(FRAME_SIZE - bounds.renderedWidth) / 2 + offset.x}px, ${(FRAME_SIZE - bounds.renderedHeight) / 2 + offset.y}px)`,
                    }
                  : { opacity: 0 }
              }
              className="pointer-events-none block select-none"
            />

            {/* Rule-of-thirds framing guide */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
            >
              <div className="border-r border-b border-white/30" />
              <div className="border-r border-b border-white/30" />
              <div className="border-b border-white/30" />
              <div className="border-r border-b border-white/30" />
              <div className="border-r border-b border-white/30" />
              <div className="border-b border-white/30" />
              <div className="border-r border-white/30" />
              <div className="border-r border-white/30" />
              <div />
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="flex w-full max-w-[280px] items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleZoomChange(zoom - 0.15)}
              aria-label="Zoom out"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-steel/50 bg-white text-slate-600 hover:bg-brand-cream/60"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <label htmlFor="avatar-crop-zoom" className="sr-only">
              Zoom level
            </label>
            <input
              id="avatar-crop-zoom"
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => handleZoomChange(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer accent-brand-primary"
            />
            <button
              type="button"
              onClick={() => handleZoomChange(zoom + 0.15)}
              aria-label="Zoom in"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-steel/50 bg-white text-slate-600 hover:bg-brand-cream/60"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              aria-label="Reset crop"
              title="Reset crop"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-steel/50 bg-white text-slate-600 hover:bg-brand-cream/60"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex w-full flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={isExporting}
              onClick={onCancel}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-brand-steel/50 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-brand-cream/60 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isExporting || !bounds}
              onClick={handleApply}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              Use Cropped Photo
            </button>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
