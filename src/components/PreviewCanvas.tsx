import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileImage,
  Printer,
  ZoomIn,
  ZoomOut,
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
import { PAPER_SPECS, resolveCodeDimensionsPx } from '../utils/layoutEngine';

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
  onLoadSample: () => void;
  onOpenData: () => void;
  onOpenSettings: () => void;
  onDownloadSingleItem: (item: BatchItem, format: ExportImageFormat) => void;
  onSecondaryExportPng: () => void;
  onSecondaryExportSvg: () => void;
  onPrintSheets: () => void;
  isExporting: boolean;
}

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

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    host.innerHTML = '';
    const { canvas, error: err } = renderSingleCodeCanvas(item, code, background);
    canvas.style.maxWidth = '100%';
    canvas.style.maxHeight = '148px';
    canvas.style.width = 'auto';
    canvas.style.height = 'auto';
    host.appendChild(canvas);
    setError(err);
  }, [item, code, background]);

  return (
    <article className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-500">
        <span className="font-mono tabular-nums">#{String(item.index + 1).padStart(3, '0')}</span>
        {error ? (
          <span className="inline-flex items-center gap-1 font-medium text-red-600">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            Invalid
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onDownload(item, defaultFormat)}
            aria-label={`Download ${item.value} as ${defaultFormat.toUpperCase()}`}
            className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            {defaultFormat.toUpperCase()}
          </button>
        )}
      </div>

      <div
        ref={canvasHostRef}
        className={`flex min-h-[120px] items-center justify-center rounded border border-slate-100 p-2.5 ${
          background === 'transparent'
            ? 'bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)] bg-[length:12px_12px]'
            : 'bg-white'
        }`}
      />

      <div className="mt-2.5 min-w-0">
        <p className="truncate font-mono text-xs font-medium text-slate-900" title={item.value}>
          {item.value}
        </p>
        {item.label && item.label !== item.value && (
          <p className="truncate text-[11px] text-slate-500" title={item.label}>
            {item.label}
          </p>
        )}
        {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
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
  onLoadSample,
  onOpenData,
  onOpenSettings,
  onDownloadSingleItem,
  onSecondaryExportPng,
  onSecondaryExportSvg,
  onPrintSheets,
  isExporting,
}: PreviewCanvasProps) {
  const [zoom, setZoom] = useState<number>(1);
  const sheetCanvasHostRef = useRef<HTMLDivElement | null>(null);
  const combinedCanvasHostRef = useRef<HTMLDivElement | null>(null);

  const safePage = Math.min(Math.max(0, currentPage), Math.max(0, sheetPlan.totalPages - 1));

  // Render live physical print sheet preview canvas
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

  // Render live combined single-image preview canvas
  useEffect(() => {
    if (outputMode !== 'combined' || items.length === 0) return;
    const host = combinedCanvasHostRef.current;
    if (!host) return;
    host.innerHTML = '';
    // Keep preview fast even for very large batches by capping preview raster dimension to 2200px
    const maxDim = Math.max(combinedPlan.widthPx, combinedPlan.heightPx);
    const previewScale = maxDim > 2200 ? 2200 / maxDim : 1;
    const canvas = renderCombinedCanvas(combinedPlan, code, combined, previewScale);
    canvas.className = 'block max-w-full h-auto';
    canvas.setAttribute('data-testid', 'combined-preview-canvas');
    host.appendChild(canvas);
  }, [outputMode, items.length, combinedPlan, code, combined]);

  const singleDims = resolveCodeDimensionsPx(code);
  const paperSpec = PAPER_SPECS[sheet.paperId];

  // Calculate base screen width for the paper sheet proportional to its physical mm width
  const basePaperDisplayPx = Math.round(Math.min(680, Math.max(360, sheetPlan.paperWidthMm * 2.85)));

  return (
    <section
      aria-label="Live output preview"
      className="flex min-w-0 flex-1 flex-col min-h-[calc(100vh-3.5rem)]"
    >
      {/* Contextual Preview Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 py-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums">
          {outputMode === 'sheet' && (
            <>
              <span className="font-semibold text-slate-900">
                {paperSpec.shortLabel} {sheet.orientation === 'landscape' ? 'Landscape' : 'Portrait'}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono">
                {sheetPlan.paperWidthMm} × {sheetPlan.paperHeightMm} mm
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                {sheetPlan.columns} × {sheetPlan.rows} grid ({sheetPlan.perPage}/page)
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                {sheetPlan.totalPages} {sheetPlan.totalPages === 1 ? 'page' : 'pages'}
              </span>
            </>
          )}

          {outputMode === 'combined' && (
            <>
              <span className="font-semibold text-slate-900">One Combined Image</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono">
                {combinedPlan.widthPx} × {combinedPlan.heightPx} px
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                {combinedPlan.columns} × {combinedPlan.rows} grid
              </span>
            </>
          )}

          {outputMode === 'single' && (
            <>
              <span className="font-semibold text-slate-900">Single Image per Code</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono">
                {singleDims.codeWidthPx + singleDims.quietZonePx * 2} ×{' '}
                {singleDims.codeHeightPx + singleDims.quietZonePx * 2 + singleDims.labelHeightPx} px each
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>{items.length} files</span>
            </>
          )}
        </div>

        {/* Secondary Export & Zoom Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {outputMode === 'sheet' && items.length > 0 && (
            <>
              <button
                type="button"
                onClick={onSecondaryExportPng}
                disabled={isExporting}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <FileImage className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                {sheetPlan.totalPages > 1 ? 'PNG ZIP' : 'PNG Sheet'}
              </button>
              <button
                type="button"
                onClick={onPrintSheets}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                Print
              </button>
            </>
          )}

          {outputMode === 'combined' && items.length > 0 && (
            <button
              type="button"
              onClick={onSecondaryExportSvg}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Download SVG
            </button>
          )}

          {outputMode !== 'single' && items.length > 0 && (
            <div className="flex items-center rounded-md border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                aria-label="Zoom out preview"
                className="px-2 py-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="border-x border-slate-200 px-2 font-mono text-[11px] text-slate-700 tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                aria-label="Zoom in preview"
                className="px-2 py-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Inline Validation / Overflow Alerts */}
      {items.length > 0 && (errorCount > 0 || (outputMode === 'sheet' && !sheetPlan.fitsOnPaper)) && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 sm:px-6 py-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              {errorCount > 0
                ? `${errorCount} ${errorCount === 1 ? 'entry cannot' : 'entries cannot'} be encoded with the current barcode standard.`
                : `Code size (${sheetPlan.cellWidthMm.toFixed(1)} × ${sheetPlan.cellHeightMm.toFixed(1)} mm) exceeds printable ${paperSpec.shortLabel} margins. Reduce code size or margins.`}
            </span>
          </div>
          {errorCount > 0 ? (
            <button
              type="button"
              onClick={onOpenData}
              className="font-semibold text-amber-950 underline hover:no-underline whitespace-nowrap"
            >
              Fix in Data
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-semibold text-amber-950 underline hover:no-underline whitespace-nowrap"
            >
              Adjust size in Settings
            </button>
          )}
        </div>
      )}

      {/* Main Drafting Viewport */}
      <div className="desk-grid relative flex-1 overflow-auto p-5 sm:p-8">
        {items.length === 0 ? (
          <div className="mx-auto my-12 max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
            <h3 className="text-base font-semibold text-slate-900">No codes in batch yet</h3>
            <p className="mt-2 text-sm text-slate-600">
              Paste numbers or text in the sidebar (one code per line) or upload a CSV file to
              generate Data Matrix, QR, or 1D barcode layouts.
            </p>
            <button
              type="button"
              onClick={onLoadSample}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors"
            >
              Load sample batch
            </button>
          </div>
        ) : outputMode === 'sheet' ? (
          <div className="flex flex-col items-center">
            {/* Multi-page Pagination Bar */}
            {sheetPlan.totalPages > 1 && (
              <div className="no-print mb-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => onChangePage(Math.max(0, safePage - 1))}
                  disabled={safePage === 0}
                  aria-label="Previous sheet page"
                  className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="px-2 font-mono text-xs font-medium text-slate-800 tabular-nums">
                  Page {safePage + 1} of {sheetPlan.totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => onChangePage(Math.min(sheetPlan.totalPages - 1, safePage + 1))}
                  disabled={safePage >= sheetPlan.totalPages - 1}
                  aria-label="Next sheet page"
                  className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Physical Paper Sheet */}
            <div
              style={{
                width: `${Math.round(basePaperDisplayPx * zoom)}px`,
                maxWidth: zoom <= 1 ? '100%' : 'none',
              }}
              className="border border-slate-300/80 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.10)]"
            >
              <div ref={sheetCanvasHostRef} />
            </div>

            <p className="no-print mt-3 font-mono text-[11px] text-slate-500 tabular-nums">
              Showing {sheetPlan.pages[safePage]?.length ?? 0} of {items.length} codes on{' '}
              {paperSpec.shortLabel} ({sheetPlan.codeWidthMm.toFixed(1)} ×{' '}
              {sheetPlan.codeHeightMm.toFixed(1)} mm symbol)
            </p>
          </div>
        ) : outputMode === 'combined' ? (
          <div className="flex flex-col items-center">
            <div
              style={{
                width: `${Math.round(Math.min(840, combinedPlan.widthPx) * zoom)}px`,
                maxWidth: zoom <= 1 ? '100%' : 'none',
              }}
              className={`border border-slate-300/80 shadow-[0_12px_32px_rgba(15,23,42,0.10)] ${
                combined.background === 'transparent'
                  ? 'bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px]'
                  : 'bg-white'
              }`}
            >
              <div ref={combinedCanvasHostRef} />
            </div>
            <p className="no-print mt-3 font-mono text-[11px] text-slate-500 tabular-nums">
              Single composite canvas · {combinedPlan.widthPx} × {combinedPlan.heightPx} px ·{' '}
              {items.length} codes
            </p>
          </div>
        ) : (
          <div
            data-testid="single-code-gallery"
            className="mx-auto grid max-w-6xl grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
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
              <div className="col-span-full rounded-lg border border-slate-200 bg-white p-4 text-center text-xs text-slate-600">
                Previewing first 120 of {items.length} items. All {items.length} individual files
                will be included when you download the ZIP archive.
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
