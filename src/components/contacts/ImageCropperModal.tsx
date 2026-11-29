import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { AlertCircle, Camera, Check, Loader2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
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
  onChooseAnother?: () => void;
}

const FRAME_SIZE = 260;

export function ImageCropperModal({
  file,
  onCancel,
  onConfirm,
  onChooseAnother,
}: ImageCropperModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(
    null
  );
  const [loadError, setLoadError] = useState<string | null>(null);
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
      setLoadError(null);
      return;
    }

    let cancelled = false;
    let fallbackBlobUrl: string | null = null;

    setImageUrl(null);
    setNaturalSize(null);
    setLoadError(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setIsExporting(false);

    // Read into a Data URL first so Android content:// file permissions never expire mid-load.
    const reader = new FileReader();
    reader.onload = () => {
      if (cancelled) return;
      if (typeof reader.result === 'string' && reader.result) {
        setImageUrl(reader.result);
      } else {
        fallbackBlobUrl = URL.createObjectURL(file);
        setImageUrl(fallbackBlobUrl);
      }
    };
    reader.onerror = () => {
      if (cancelled) return;
      try {
        fallbackBlobUrl = URL.createObjectURL(file);
        setImageUrl(fallbackBlobUrl);
      } catch {
        setLoadError('Could not read the selected photo. Please try another image.');
      }
    };
    reader.readAsDataURL(file);

    return () => {
      cancelled = true;
      if (reader.readyState === FileReader.LOADING) {
        reader.abort();
      }
      if (fallbackBlobUrl) {
        URL.revokeObjectURL(fallbackBlobUrl);
      }
    };
  }, [file]);

  // Handle cached/synchronous decode where onLoad may already have completed
  useEffect(() => {
    const el = imgRef.current;
    if (!imageUrl || !el) return;
    if (el.complete && el.naturalWidth > 0 && !naturalSize) {
      setNaturalSize({
        width: el.naturalWidth,
        height: el.naturalHeight,
      });
    }
  }, [imageUrl, naturalSize]);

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
      {file && (
        <div className="flex flex-col items-center gap-5">
          {loadError ? (
            <div
              role="alert"
              className="flex w-full flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-sm text-red-900"
            >
              <AlertCircle className="h-7 w-7 text-red-600" aria-hidden="true" />
              <p className="font-medium">{loadError}</p>
              {onChooseAnother && (
                <button
                  type="button"
                  onClick={onChooseAnother}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  Choose Another Photo
                </button>
              )}
            </div>
          ) : (
            <>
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
                {!bounds && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs font-medium text-slate-500">
                    <Loader2 className="h-6 w-6 animate-spin text-brand-primary" aria-hidden="true" />
                    <span>Loading photo...</span>
                  </div>
                )}

                {imageUrl && (
                  <img
                    ref={imgRef}
                    src={imageUrl}
                    alt="Crop preview"
                    draggable={false}
                    onLoad={(e) => {
                      const el = e.currentTarget;
                      const w = el.naturalWidth || el.width;
                      const h = el.naturalHeight || el.height;
                      if (w > 0 && h > 0) {
                        setNaturalSize({ width: w, height: h });
                      } else {
                        setLoadError(
                          'This image could not be decoded. Try choosing a JPG, PNG, or WebP photo.'
                        );
                      }
                    }}
                    onError={() => {
                      setLoadError(
                        'This image format (such as HEIC) is not supported on this browser. Please select a JPG, PNG, or WebP photo.'
                      );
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
                        : {
                            position: 'absolute',
                            opacity: 0,
                            pointerEvents: 'none',
                          }
                    }
                    className="pointer-events-none block select-none"
                  />
                )}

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
                  disabled={!bounds}
                  onClick={() => handleZoomChange(zoom - 0.15)}
                  aria-label="Zoom out"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-steel/50 bg-white text-slate-600 hover:bg-brand-cream/60 disabled:opacity-40"
                >
                  <ZoomOut className="h-4 w-4" aria-hidden="true" />
                </button>
                <label htmlFor="avatar-crop-zoom" className="sr-only">
                  Zoom level
                </label>
                <input
                  id="avatar-crop-zoom"
                  type="range"
                  disabled={!bounds}
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => handleZoomChange(Number(e.target.value))}
                  className="h-2 flex-1 cursor-pointer accent-brand-primary disabled:opacity-40"
                />
                <button
                  type="button"
                  disabled={!bounds}
                  onClick={() => handleZoomChange(zoom + 0.15)}
                  aria-label="Zoom in"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-steel/50 bg-white text-slate-600 hover:bg-brand-cream/60 disabled:opacity-40"
                >
                  <ZoomIn className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!bounds}
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  aria-label="Reset crop"
                  title="Reset crop"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-steel/50 bg-white text-slate-600 hover:bg-brand-cream/60 disabled:opacity-40"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </>
          )}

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
              disabled={isExporting || !bounds || Boolean(loadError)}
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
