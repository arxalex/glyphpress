import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileText,
  Image,
  Loader2,
} from 'lucide-react';
import type {
  BackgroundStyle,
  BatchItem,
  CodeSettings,
  CombinedLayoutPlan,
  CombinedSettings,
  ExportImageFormat,
  OutputMode,
  SheetLayoutPlan,
  SheetSettings,
} from '../types/batch';
import {
  renderCombinedCanvas,
  renderSheetPageCanvas,
  renderSingleCodeCanvas,
} from '../utils/barcodeRenderer';
import { PAPER_SPECS } from '../utils/layoutEngine';

interface PreviewCanvasProps {
  items: BatchItem[];
  errorCount: number;
  outputMode: OutputMode;
  code: CodeSettings;
  sheet: SheetSettings;
  sheetPlan: SheetLayoutPlan;
  combined: CombinedSettings;
  combinedPlan: CombinedLayoutPlan;
  single: { format: ExportImageFormat; background: BackgroundStyle };
  currentPage: number;
  onChangePage: (page: number) => void;
  onOpenData: () => void;
  onOpenSettings: () => void;
  onPrimaryExport: () => void;
  onDownloadSingleItem: (item: BatchItem, format: ExportImageFormat) => void;
  isExporting: boolean;
  exportProgressText: string | null;
}

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3;

function SingleCodeTile({
  item,
  code,
  background,
  defaultFormat,
  onDownload,
}: {
  item: BatchItem;
  code: CodeSettings;
  background: BackgroundStyle;
  defaultFormat: ExportImageFormat;
  onDownload: (item: BatchItem, format: ExportImageFormat) => void;
}) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const effectiveBg: BackgroundStyle = defaultFormat === 'jpg' ? 'white' : background;

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    host.innerHTML = '';
    const { canvas, error: err } = renderSingleCodeCanvas(item, code, effectiveBg);
    canvas.style.maxWidth = '100%';
    canvas.style.maxHeight = '148px';
    canvas.style.width = 'auto';
    canvas.style.height = 'auto';
    host.appendChild(canvas);
    setError(err);
  }, [item, code, effectiveBg]);

  return (
    <article className="flex flex-col justify-between rounded-lg border border-neutral-200 bg-white p-3.5 transition-colors hover:border-neutral-400">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-neutral-500">
        <span className="font-mono tabular-nums">#{String(item.index + 1).padStart(3, '0')}</span>
        {error ? (
          <span className="inline-flex items-center gap-1 font-semibold text-neutral-950">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            Invalid
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onDownload(item, defaultFormat)}
            aria-label={`Download ${item.value} as ${defaultFormat.toUpperCase()}`}
            className="inline-flex items-center gap-1 font-medium text-neutral-900 hover:underline whitespace-nowrap"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            {defaultFormat.toUpperCase()}
          </button>
        )}
      </div>

      <div
        ref={canvasHostRef}
        className={`flex min-h-[120px] items-center justify-center rounded border border-neutral-100 p-2.5 ${
          effectiveBg === 'transparent'
            ? 'bg-[repeating-conic-gradient(#e5e5e5_0%_25%,#ffffff_0%_50%)] bg-[length:12px_12px]'
            : 'bg-white'
        }`}
      />

      <div className="mt-2.5 min-w-0">
        <p className="truncate font-mono text-xs font-medium text-neutral-950" title={item.value}>
          {item.value}
        </p>
        {item.label && item.label !== item.value && (
          <p className="truncate text-[11px] text-neutral-500" title={item.label}>
            {item.label}
          </p>
        )}
        {error && <p className="mt-1 text-[11px] font-medium text-neutral-800">{error}</p>}
      </div>
    </article>
  );
}

export function PreviewCanvas({
  items,
  errorCount,
  outputMode,
  code,
  sheet,
  sheetPlan,
  combined,
  combinedPlan,
  single,
  currentPage,
  onChangePage,
  onOpenData,
  onOpenSettings,
  onPrimaryExport,
  onDownloadSingleItem,
  isExporting,
  exportProgressText,
}: PreviewCanvasProps) {
  const [zoom, setZoom] = useState<number>(1);
  const zoomRef = useRef<number>(1);
  const pinchStartDistRef = useRef<number>(0);
  const pinchStartZoomRef = useRef<number>(1);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sheetCanvasHostRef = useRef<HTMLDivElement | null>(null);
  const combinedCanvasHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const safePage = Math.min(Math.max(0, currentPage), Math.max(0, sheetPlan.totalPages - 1));
  const combinedBg: BackgroundStyle = combined.format === 'jpg' ? 'white' : combined.background;

  // Pinch-to-zoom (touch) and Alt/Option + scroll wheel (plus trackpad Ctrl+wheel pinch)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || outputMode === 'single' || items.length === 0) return;

    const clampZoom = (val: number) => Number(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, val)).toFixed(3));

    const handleWheel = (e: WheelEvent) => {
      if (!e.altKey && !e.ctrlKey) return;
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0025);
      setZoom((prev) => clampZoom(prev * factor));
    };

    const getTouchDistance = (touches: TouchList) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchStartDistRef.current = getTouchDistance(e.touches);
        pinchStartZoomRef.current = zoomRef.current;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current > 0) {
        e.preventDefault();
        const currentDist = getTouchDistance(e.touches);
        const ratio = currentDist / pinchStartDistRef.current;
        setZoom(clampZoom(pinchStartZoomRef.current * ratio));
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStartDistRef.current = 0;
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [outputMode, items.length]);

  useEffect(() => {
    if (outputMode !== 'sheet' || items.length === 0) return;
    const host = sheetCanvasHostRef.current;
    if (!host) return;
    host.innerHTML = '';
    const previewDpi = 135;
    const canvas = renderSheetPageCanvas(sheetPlan, safePage, code, sheet, previewDpi);
    canvas.className = 'block w-full h-auto';
    canvas.setAttribute('data-testid', 'sheet-preview-canvas');
    host.appendChild(canvas);
  }, [outputMode, items.length, sheetPlan, safePage, code, sheet]);

  useEffect(() => {
    if (outputMode !== 'combined' || items.length === 0) return;
    const host = combinedCanvasHostRef.current;
    if (!host) return;
    host.innerHTML = '';
    const maxDim = Math.max(combinedPlan.widthPx, combinedPlan.heightPx);
    const previewScale = maxDim > 2200 ? 2200 / maxDim : 1;
    const effectiveCombined: CombinedSettings = { ...combined, background: combinedBg };
    const canvas = renderCombinedCanvas(combinedPlan, code, effectiveCombined, previewScale);
    canvas.className = 'block max-w-full h-auto';
    canvas.setAttribute('data-testid', 'combined-preview-canvas');
    host.appendChild(canvas);
  }, [outputMode, items.length, combinedPlan, code, combined, combinedBg]);

  const paperSpec = PAPER_SPECS[sheet.paperId];
  const basePaperDisplayPx = Math.round(Math.min(680, Math.max(360, sheetPlan.paperWidthMm * 2.85)));

  const exportButtonLabel = (() => {
    if (isExporting) return exportProgressText || 'Exporting…';
    if (outputMode === 'sheet') return 'Export PDF';
    if (outputMode === 'combined') return `Export ${combined.format.toUpperCase()}`;
    return items.length === 1 ? `Export ${single.format.toUpperCase()}` : 'Export ZIP';
  })();

  return (
    <section
      aria-label="Export preview"
      className="flex min-w-0 flex-1 flex-col"
    >
      {/* Inline Validation / Overflow Alerts */}
      {items.length > 0 && (errorCount > 0 || (outputMode === 'sheet' && !sheetPlan.fitsOnPaper)) && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-neutral-300 bg-neutral-100 px-4 sm:px-6 py-2 text-xs text-neutral-950">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-neutral-900" aria-hidden="true" />
            <span>
              {errorCount > 0
                ? `${errorCount} invalid ${errorCount === 1 ? 'entry' : 'entries'}`
                : `Code size exceeds ${paperSpec.shortLabel} margins`}
            </span>
          </div>
          {errorCount > 0 ? (
            <button
              type="button"
              onClick={onOpenData}
              className="font-semibold text-neutral-950 underline hover:no-underline whitespace-nowrap"
            >
              Fix in Data
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-semibold text-neutral-950 underline hover:no-underline whitespace-nowrap"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {/* Main Preview Viewport (Pinch-to-zoom & Alt/Option+Wheel zoom enabled) */}
      <div
        ref={viewportRef}
        data-testid="export-viewport"
        data-zoom={Math.round(zoom * 100)}
        className="desk-grid relative flex-1 px-5 py-6 sm:px-8 sm:py-8"
      >
        {items.length === 0 ? (
          <div className="mx-auto my-16 max-w-xs rounded-xl border border-neutral-200 bg-white p-8 text-center">
            <p className="text-sm font-medium text-neutral-900">No codes yet</p>
            <button
              type="button"
              onClick={onOpenData}
              className="mt-4 inline-flex items-center justify-center rounded-lg bg-neutral-950 px-5 py-2.5 text-base font-medium text-white hover:bg-neutral-800 transition-colors"
            >
              Add Data
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="flex w-full flex-col items-center overflow-x-auto pb-2">
              {outputMode === 'sheet' ? (
                <>
                  {sheetPlan.totalPages > 1 && (
                    <div className="no-print mb-4 inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-2 py-1 shadow-xs">
                      <button
                        type="button"
                        onClick={() => onChangePage(Math.max(0, safePage - 1))}
                        disabled={safePage === 0}
                        aria-label="Previous sheet page"
                        className="rounded p-1 text-neutral-600 hover:bg-neutral-100 disabled:opacity-40"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="px-2 font-mono text-xs font-medium text-neutral-900 tabular-nums">
                        {safePage + 1} / {sheetPlan.totalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangePage(Math.min(sheetPlan.totalPages - 1, safePage + 1))}
                        disabled={safePage >= sheetPlan.totalPages - 1}
                        aria-label="Next sheet page"
                        className="rounded p-1 text-neutral-600 hover:bg-neutral-100 disabled:opacity-40"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <div
                    style={{
                      width: `${Math.round(basePaperDisplayPx * zoom)}px`,
                      maxWidth: zoom <= 1 ? '100%' : 'none',
                    }}
                    className="border border-neutral-300 bg-white shadow-[0_12px_32px_rgba(0,0,0,0.08)]"
                  >
                    <div ref={sheetCanvasHostRef} />
                  </div>
                </>
              ) : outputMode === 'combined' ? (
                <div
                  style={{
                    width: `${Math.round(Math.min(840, combinedPlan.widthPx) * zoom)}px`,
                    maxWidth: zoom <= 1 ? '100%' : 'none',
                  }}
                  className={`border border-neutral-300 shadow-[0_12px_32px_rgba(0,0,0,0.08)] ${
                    combinedBg === 'transparent'
                      ? 'bg-[repeating-conic-gradient(#e5e5e5_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px]'
                      : 'bg-white'
                  }`}
                >
                  <div ref={combinedCanvasHostRef} />
                </div>
              ) : (
                <div
                  data-testid="single-code-gallery"
                  className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
                >
                  {items.slice(0, 120).map((item) => (
                    <SingleCodeTile
                      key={item.id}
                      item={item}
                      code={code}
                      background={single.background}
                      defaultFormat={single.format}
                      onDownload={onDownloadSingleItem}
                    />
                  ))}
                  {items.length > 120 && (
                    <div className="col-span-full rounded-lg border border-neutral-200 bg-white p-4 text-center text-xs text-neutral-600">
                      Showing 120 of {items.length} (all included in ZIP)
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Single Sticky Primary Export Button (50px from bottom edge while scrolling, rests below preview at end) */}
            <div className="no-print pointer-events-none sticky bottom-[50px] z-20 mt-6 flex w-full justify-center">
              <button
                type="button"
                onClick={onPrimaryExport}
                disabled={items.length === 0 || isExporting}
                data-testid="primary-export-btn"
                className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-lg bg-neutral-950 px-6 text-base font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.24)] transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : outputMode === 'sheet' ? (
                  <FileText className="h-4 w-4" aria-hidden="true" />
                ) : outputMode === 'combined' || items.length === 1 ? (
                  <Image className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <FileArchive className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{exportButtonLabel}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
