import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import type {
  BackgroundStyle,
  BarcodeSubtype,
  BatchItem,
  CodeSettings,
  CombinedLayoutPlan,
  CombinedSettings,
  ExportImageFormat,
  OutputMode,
  PaperFormatId,
  PaperOrientation,
  PresetConfig,
  SheetLayoutPlan,
  SheetSettings,
  SizeUnit,
  SymbologyCategory,
} from '../types/batch';
import { renderSingleCodeCanvas } from '../utils/barcodeRenderer';
import { isSquareSymbology, PAPER_SPECS, resolveCodeDimensionsPx } from '../utils/layoutEngine';
import { STUDIO_PRESETS } from '../utils/presets';

interface SettingsSectionViewProps {
  items: BatchItem[];
  errorCount: number;
  activePresetId: string | null;
  onApplyPreset: (preset: PresetConfig) => void;
  code: CodeSettings;
  onChangeCode: (patch: Partial<CodeSettings>) => void;
  outputMode: OutputMode;
  onChangeOutputMode: (mode: OutputMode) => void;
  sheet: SheetSettings;
  onChangeSheet: (patch: Partial<SheetSettings>) => void;
  sheetPlan: SheetLayoutPlan;
  combined: CombinedSettings;
  onChangeCombined: (patch: Partial<CombinedSettings>) => void;
  combinedPlan: CombinedLayoutPlan;
  single: { format: ExportImageFormat; background: BackgroundStyle };
  onChangeSingle: (patch: Partial<{ format: ExportImageFormat; background: BackgroundStyle }>) => void;
  onGoToData: () => void;
}

const BARCODE_SUBTYPES: Array<{ id: BarcodeSubtype; label: string; hint: string }> = [
  { id: 'code128', label: 'Code 128 (Alphanumeric)', hint: 'Any ASCII text or numbers' },
  { id: 'code39', label: 'Code 39 (Industrial)', hint: 'Uppercase A–Z, 0–9, - . $ / + %' },
  { id: 'ean13', label: 'EAN-13 (Retail)', hint: '12 or 13 numeric digits' },
  { id: 'upca', label: 'UPC-A (US Retail)', hint: '11 or 12 numeric digits' },
  { id: 'itf14', label: 'ITF-14 (Carton / GTIN)', hint: '13 or 14 numeric digits' },
];

export function SettingsSectionView({
  items,
  errorCount,
  activePresetId,
  onApplyPreset,
  code,
  onChangeCode,
  outputMode,
  onChangeOutputMode,
  sheet,
  onChangeSheet,
  sheetPlan,
  combined,
  onChangeCombined,
  combinedPlan,
  single,
  onChangeSingle,
  onGoToData,
}: SettingsSectionViewProps) {
  const samplePreviewRef = useRef<HTMLDivElement | null>(null);
  const square = isSquareSymbology(code.category);
  const previewItem: BatchItem = items[0] ?? {
    id: 'preview-sample',
    index: 0,
    value: code.category === 'barcode' && code.barcodeSubtype === 'ean13' ? '4006381333931' : 'SAMPLE-001',
  };

  useEffect(() => {
    const host = samplePreviewRef.current;
    if (!host) return;
    host.innerHTML = '';
    const bg: BackgroundStyle =
      outputMode === 'combined'
        ? combined.background
        : outputMode === 'single'
          ? single.background
          : 'white';
    const { canvas } = renderSingleCodeCanvas(previewItem, code, bg);
    canvas.style.maxWidth = '100%';
    canvas.style.maxHeight = '180px';
    canvas.style.width = 'auto';
    canvas.style.height = 'auto';
    host.appendChild(canvas);
  }, [previewItem, code, outputMode, combined.background, single.background]);

  const activeBarcodeHint = BARCODE_SUBTYPES.find((s) => s.id === code.barcodeSubtype)?.hint;
  const paperSpec = PAPER_SPECS[sheet.paperId];
  const singleDims = resolveCodeDimensionsPx(code);

  return (
    <main className="mx-auto max-w-[1380px] px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-6">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Format &amp; Layout Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose a quick preset or fine-tune symbology, individual code dimensions, and sheet layout.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left/Main Column: Presets + Format + Size + Output Layout */}
        <div className="space-y-6 lg:col-span-8">
          {/* Presets inside Settings */}
          <section aria-label="Quick presets" className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Quick Presets</h2>
              <span className="text-xs text-slate-500">One-click format, size, and page templates</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {STUDIO_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset)}
                    aria-pressed={isSelected}
                    className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#1D4ED8] bg-[#1D4ED8]/[0.04]'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{preset.title}</span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                      )}
                    </div>
                    <span className="mt-1 font-mono text-[11px] text-slate-500">{preset.specs}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Code Format & Size */}
          <section
            aria-label="Code format and size"
            className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200"
          >
            {/* Format Block */}
            <div className="p-5">
              <h2 className="mb-3.5 text-sm font-semibold text-slate-900">Code Format</h2>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-600">Symbology</span>
                  <div
                    role="radiogroup"
                    aria-label="Code symbology"
                    className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
                  >
                    {(
                      [
                        { id: 'datamatrix', label: 'Data Matrix' },
                        { id: 'qrcode', label: 'QR Code' },
                        { id: 'barcode', label: 'Barcode' },
                      ] as Array<{ id: SymbologyCategory; label: string }>
                    ).map((cat) => {
                      const active = code.category === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onChangeCode({ category: cat.id })}
                          className={`rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>

                  {code.category === 'barcode' && (
                    <div className="mt-3">
                      <label
                        htmlFor="barcode-subtype"
                        className="mb-1 block text-xs font-medium text-slate-600"
                      >
                        Linear barcode standard
                      </label>
                      <select
                        id="barcode-subtype"
                        value={code.barcodeSubtype}
                        onChange={(e) =>
                          onChangeCode({ barcodeSubtype: e.target.value as BarcodeSubtype })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                      >
                        {BARCODE_SUBTYPES.map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.label}
                          </option>
                        ))}
                      </select>
                      {activeBarcodeHint && (
                        <p className="mt-1 text-[11px] text-slate-500">{activeBarcodeHint}</p>
                      )}
                    </div>
                  )}

                  {code.category === 'qrcode' && (
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-600">Error correction</span>
                      <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
                        {(['L', 'M', 'Q', 'H'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => onChangeCode({ ecLevel: lvl })}
                            aria-pressed={code.ecLevel === lvl}
                            className={`rounded px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                              code.ecLevel === lvl
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <span className="block text-xs font-medium text-slate-600">Caption</span>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={code.showLabel}
                      onChange={(e) => onChangeCode({ showLabel: e.target.checked })}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    <span>Show human-readable caption below each code</span>
                  </label>
                  {code.showLabel && (
                    <div className="pt-1">
                      <div className="mb-1.5 flex items-center justify-between">
                        <label htmlFor="label-size-pt" className="text-xs font-medium text-slate-600">
                          Caption font size
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            id="label-size-pt"
                            type="number"
                            min={6}
                            max={20}
                            step={1}
                            value={code.labelFontSizePt}
                            onChange={(e) =>
                              onChangeCode({
                                labelFontSizePt: Math.min(20, Math.max(6, Number(e.target.value) || 8)),
                              })
                            }
                            className="w-16 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                          />
                          <span className="font-mono text-xs text-slate-400">pt</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        aria-label="Caption font size in points"
                        min={6}
                        max={20}
                        step={1}
                        value={code.labelFontSizePt}
                        onChange={(e) => onChangeCode({ labelFontSizePt: Number(e.target.value) })}
                        className="w-full cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Code Size Block */}
            <div className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Code Size</h2>
                <div className="flex items-center gap-2">
                  <div
                    role="group"
                    aria-label="Measurement unit"
                    className="flex items-center rounded-md bg-slate-100 p-0.5"
                  >
                    {(['mm', 'px'] as SizeUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => onChangeCode({ unit: u })}
                        aria-pressed={code.unit === u}
                        className={`rounded px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                          code.unit === u
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                  <select
                    aria-label="Print resolution DPI"
                    value={code.dpi}
                    onChange={(e) => onChangeCode({ dpi: Number(e.target.value) as 150 | 300 })}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option value={150}>150 DPI</option>
                    <option value={300}>300 DPI</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {code.unit === 'mm' ? (
                  <>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label htmlFor="code-width-mm" className="text-xs font-medium text-slate-600">
                          {square ? 'Square size' : 'Barcode width'}
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            id="code-width-mm"
                            type="number"
                            min={10}
                            max={160}
                            step={1}
                            value={code.widthMm}
                            onChange={(e) =>
                              onChangeCode({
                                widthMm: Math.min(160, Math.max(10, Number(e.target.value) || 10)),
                              })
                            }
                            className="w-16 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                          />
                          <span className="font-mono text-xs text-slate-400">mm</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        aria-label={square ? 'Square size in millimeters' : 'Barcode width in millimeters'}
                        min={10}
                        max={140}
                        step={1}
                        value={Math.min(140, code.widthMm)}
                        onChange={(e) => onChangeCode({ widthMm: Number(e.target.value) })}
                        className="w-full cursor-pointer"
                      />
                    </div>

                    {!square && (
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label htmlFor="code-height-mm" className="text-xs font-medium text-slate-600">
                            Bar height
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              id="code-height-mm"
                              type="number"
                              min={8}
                              max={80}
                              step={1}
                              value={code.heightMm}
                              onChange={(e) =>
                                onChangeCode({
                                  heightMm: Math.min(80, Math.max(8, Number(e.target.value) || 8)),
                                })
                              }
                              className="w-16 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                            />
                            <span className="font-mono text-xs text-slate-400">mm</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          aria-label="Barcode height in millimeters"
                          min={8}
                          max={80}
                          step={1}
                          value={Math.min(80, code.heightMm)}
                          onChange={(e) => onChangeCode({ heightMm: Number(e.target.value) })}
                          className="w-full cursor-pointer"
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label htmlFor="code-width-px" className="text-xs font-medium text-slate-600">
                          {square ? 'Square size' : 'Barcode width'}
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            id="code-width-px"
                            type="number"
                            min={64}
                            max={1200}
                            step={8}
                            value={code.widthPx}
                            onChange={(e) =>
                              onChangeCode({
                                widthPx: Math.min(1200, Math.max(64, Number(e.target.value) || 64)),
                              })
                            }
                            className="w-18 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                          />
                          <span className="font-mono text-xs text-slate-400">px</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        aria-label={square ? 'Square size in pixels' : 'Barcode width in pixels'}
                        min={64}
                        max={800}
                        step={8}
                        value={Math.min(800, code.widthPx)}
                        onChange={(e) => onChangeCode({ widthPx: Number(e.target.value) })}
                        className="w-full cursor-pointer"
                      />
                    </div>

                    {!square && (
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label htmlFor="code-height-px" className="text-xs font-medium text-slate-600">
                            Bar height
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              id="code-height-px"
                              type="number"
                              min={40}
                              max={600}
                              step={4}
                              value={code.heightPx}
                              onChange={(e) =>
                                onChangeCode({
                                  heightPx: Math.min(600, Math.max(40, Number(e.target.value) || 40)),
                                })
                              }
                              className="w-18 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                            />
                            <span className="font-mono text-xs text-slate-400">px</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          aria-label="Barcode height in pixels"
                          min={40}
                          max={400}
                          step={4}
                          value={Math.min(400, code.heightPx)}
                          onChange={(e) => onChangeCode({ heightPx: Number(e.target.value) })}
                          className="w-full cursor-pointer"
                        />
                      </div>
                    )}
                  </>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="quiet-zone-mm" className="text-xs font-medium text-slate-600">
                      Quiet zone padding
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id="quiet-zone-mm"
                        type="number"
                        min={0}
                        max={12}
                        step={0.5}
                        value={code.quietZoneMm}
                        onChange={(e) =>
                          onChangeCode({
                            quietZoneMm: Math.min(12, Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        className="w-16 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                      />
                      <span className="font-mono text-xs text-slate-400">mm</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label="Quiet zone padding in millimeters"
                    min={0}
                    max={10}
                    step={0.5}
                    value={Math.min(10, code.quietZoneMm)}
                    onChange={(e) => onChangeCode({ quietZoneMm: Number(e.target.value) })}
                    className="w-full cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Standalone Output Format Card Block */}
          <section
            aria-label="Output format"
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="mb-3.5 text-sm font-semibold text-slate-900">Output Format</h2>

            <div
              role="radiogroup"
              aria-label="Output layout mode"
              className="mb-5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 max-w-md"
            >
              {(
                [
                  { id: 'sheet', label: 'Print Sheet' },
                  { id: 'combined', label: 'One Image' },
                  { id: 'single', label: 'Per Code' },
                ] as Array<{ id: OutputMode; label: string }>
              ).map((mode) => {
                const active = outputMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChangeOutputMode(mode.id)}
                    className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>

            {outputMode === 'sheet' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="paper-format-select"
                      className="mb-1.5 block text-xs font-medium text-slate-600"
                    >
                      Paper size
                    </label>
                    <select
                      id="paper-format-select"
                      value={sheet.paperId}
                      onChange={(e) => onChangeSheet({ paperId: e.target.value as PaperFormatId })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                    >
                      {Object.values(PAPER_SPECS).map((spec) => (
                        <option key={spec.id} value={spec.id}>
                          {spec.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">Orientation</span>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                      {(['portrait', 'landscape'] as PaperOrientation[]).map((orient) => (
                        <button
                          key={orient}
                          type="button"
                          onClick={() => onChangeSheet({ orientation: orient })}
                          aria-pressed={sheet.orientation === orient}
                          className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                            sheet.orientation === orient
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {orient}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="sheet-margin-mm" className="text-xs font-medium text-slate-600">
                        Margin
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="sheet-margin-mm"
                          type="number"
                          min={0}
                          max={40}
                          step={1}
                          value={sheet.marginMm}
                          onChange={(e) =>
                            onChangeSheet({ marginMm: Math.min(40, Math.max(0, Number(e.target.value) || 0)) })
                          }
                          className="w-14 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                        />
                        <span className="font-mono text-xs text-slate-400">mm</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label="Page margin in millimeters"
                      min={0}
                      max={40}
                      step={1}
                      value={sheet.marginMm}
                      onChange={(e) => onChangeSheet({ marginMm: Number(e.target.value) })}
                      className="w-full cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="sheet-gapx-mm" className="text-xs font-medium text-slate-600">
                        Col gap
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="sheet-gapx-mm"
                          type="number"
                          min={0}
                          max={30}
                          step={1}
                          value={sheet.gapXMm}
                          onChange={(e) =>
                            onChangeSheet({ gapXMm: Math.min(30, Math.max(0, Number(e.target.value) || 0)) })
                          }
                          className="w-14 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                        />
                        <span className="font-mono text-xs text-slate-400">mm</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label="Column gap in millimeters"
                      min={0}
                      max={30}
                      step={1}
                      value={sheet.gapXMm}
                      onChange={(e) => onChangeSheet({ gapXMm: Number(e.target.value) })}
                      className="w-full cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="sheet-gapy-mm" className="text-xs font-medium text-slate-600">
                        Row gap
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="sheet-gapy-mm"
                          type="number"
                          min={0}
                          max={30}
                          step={1}
                          value={sheet.gapYMm}
                          onChange={(e) =>
                            onChangeSheet({ gapYMm: Math.min(30, Math.max(0, Number(e.target.value) || 0)) })
                          }
                          className="w-14 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                        />
                        <span className="font-mono text-xs text-slate-400">mm</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label="Row gap in millimeters"
                      min={0}
                      max={30}
                      step={1}
                      value={sheet.gapYMm}
                      onChange={(e) => onChangeSheet({ gapYMm: Number(e.target.value) })}
                      className="w-full cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={sheet.showCutGuides}
                      onChange={(e) => onChangeSheet({ showCutGuides: e.target.checked })}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    <span>Show dashed cut guides</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={sheet.centerGrid}
                      onChange={(e) => onChangeSheet({ centerGrid: e.target.checked })}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    <span>Center grid horizontally on sheet</span>
                  </label>
                </div>
              </div>
            )}

            {outputMode === 'combined' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="combined-cols" className="text-xs font-medium text-slate-600">
                        Columns
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="combined-cols"
                          type="number"
                          min={0}
                          max={16}
                          step={1}
                          value={combined.columns}
                          onChange={(e) =>
                            onChangeCombined({
                              columns: Math.min(16, Math.max(0, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-14 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                        />
                        <span className="font-mono text-[11px] text-slate-400">
                          {combined.columns === 0 ? 'auto' : 'cols'}
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label="Grid columns (0 for auto)"
                      min={0}
                      max={16}
                      step={1}
                      value={combined.columns}
                      onChange={(e) => onChangeCombined({ columns: Number(e.target.value) })}
                      className="w-full cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="combined-gap" className="text-xs font-medium text-slate-600">
                        Gap
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="combined-gap"
                          type="number"
                          min={0}
                          max={120}
                          step={4}
                          value={combined.gapPx}
                          onChange={(e) =>
                            onChangeCombined({
                              gapPx: Math.min(120, Math.max(0, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-14 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                        />
                        <span className="font-mono text-xs text-slate-400">px</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label="Cell gap in pixels"
                      min={0}
                      max={120}
                      step={4}
                      value={combined.gapPx}
                      onChange={(e) => onChangeCombined({ gapPx: Number(e.target.value) })}
                      className="w-full cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="combined-pad" className="text-xs font-medium text-slate-600">
                        Padding
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="combined-pad"
                          type="number"
                          min={0}
                          max={160}
                          step={4}
                          value={combined.paddingPx}
                          onChange={(e) =>
                            onChangeCombined({
                              paddingPx: Math.min(160, Math.max(0, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-14 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                        />
                        <span className="font-mono text-xs text-slate-400">px</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label="Outer padding in pixels"
                      min={0}
                      max={160}
                      step={4}
                      value={combined.paddingPx}
                      onChange={(e) => onChangeCombined({ paddingPx: Number(e.target.value) })}
                      className="w-full cursor-pointer"
                    />
                  </div>
                </div>

                <div className="max-w-xs">
                  <span className="mb-1.5 block text-xs font-medium text-slate-600">Background</span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                    {(['white', 'transparent'] as BackgroundStyle[]).map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => onChangeCombined({ background: bg })}
                        aria-pressed={combined.background === bg}
                        className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                          combined.background === bg
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {bg}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {outputMode === 'single' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-600">File format</span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                    {(['png', 'svg'] as ExportImageFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => onChangeSingle({ format: fmt })}
                        aria-pressed={single.format === fmt}
                        className={`rounded-md py-1.5 font-mono text-xs font-medium uppercase transition-colors ${
                          single.format === fmt
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-600">Background</span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                    {(['white', 'transparent'] as BackgroundStyle[]).map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => onChangeSingle({ background: bg })}
                        aria-pressed={single.background === bg}
                        className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                          single.background === bg
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {bg}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Column: Live Single-Code Specimen & Output Geometry Summary */}
        <aside
          aria-label="Live configuration summary"
          className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 lg:sticky lg:top-20"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Code Specimen</h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {code.unit === 'mm'
                ? `${code.widthMm} × ${square ? code.widthMm : code.heightMm} mm`
                : `${code.widthPx} × ${square ? code.widthPx : code.heightPx} px`}
            </span>
          </div>

          <div
            ref={samplePreviewRef}
            className="flex min-h-[170px] items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC] p-4"
          />

          <dl className="mt-4 divide-y divide-slate-100 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Batch count</dt>
              <dd className="font-mono font-medium text-slate-900 tabular-nums">
                {items.length} codes
                {errorCount > 0 && (
                  <button
                    type="button"
                    onClick={onGoToData}
                    className="ml-2 font-sans text-red-600 underline hover:no-underline"
                  >
                    ({errorCount} err)
                  </button>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Output mode</dt>
              <dd className="font-medium text-slate-900">
                {outputMode === 'sheet'
                  ? `${paperSpec.shortLabel} ${sheet.orientation}`
                  : outputMode === 'combined'
                    ? 'One combined image'
                    : `Single ${single.format.toUpperCase()} per code`}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Calculated output</dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {outputMode === 'sheet'
                  ? `${sheetPlan.perPage}/page · ${sheetPlan.totalPages} ${sheetPlan.totalPages === 1 ? 'page' : 'pages'}`
                  : outputMode === 'combined'
                    ? `${combinedPlan.widthPx} × ${combinedPlan.heightPx} px`
                    : `${singleDims.codeWidthPx + singleDims.quietZonePx * 2} × ${singleDims.codeHeightPx + singleDims.quietZonePx * 2 + singleDims.labelHeightPx} px`}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </main>
  );
}
