import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Barcode, Check, ChevronDown, QrCode } from 'lucide-react';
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
import { DataMatrixLogo } from './DataMatrixLogo';
import { renderSingleCodeCanvas } from '../utils/barcodeRenderer';
import { isSquareSymbology, PAPER_SPECS, resolveCodeDimensionsPx } from '../utils/layoutEngine';
import { PRIMARY_PRESET_COUNT, STUDIO_PRESETS } from '../utils/presets';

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
  onNext: () => void;
}

const BARCODE_SUBTYPES: Array<{ id: BarcodeSubtype; label: string }> = [
  { id: 'code128', label: 'Code 128' },
  { id: 'code39', label: 'Code 39' },
  { id: 'ean13', label: 'EAN-13' },
  { id: 'upca', label: 'UPC-A' },
  { id: 'itf14', label: 'ITF-14' },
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
  onNext,
}: SettingsSectionViewProps) {
  const samplePreviewRef = useRef<HTMLDivElement | null>(null);
  const [showMorePresets, setShowMorePresets] = useState(false);
  const [showCodeAdvanced, setShowCodeAdvanced] = useState(false);
  const [showOutputAdvanced, setShowOutputAdvanced] = useState(false);

  const square = isSquareSymbology(code.category);
  const previewItem: BatchItem = items[0] ?? {
    id: 'preview-specimen',
    index: 0,
    value: code.category === 'barcode' && code.barcodeSubtype === 'ean13' ? '4006381333931' : '00000001',
  };

  useEffect(() => {
    const host = samplePreviewRef.current;
    if (!host) return;
    host.innerHTML = '';
    const bg: BackgroundStyle =
      outputMode === 'combined'
        ? combined.format === 'jpg'
          ? 'white'
          : combined.background
        : outputMode === 'single'
          ? single.format === 'jpg'
            ? 'white'
            : single.background
          : 'white';
    const { canvas } = renderSingleCodeCanvas(previewItem, code, bg);
    canvas.style.maxWidth = '100%';
    canvas.style.maxHeight = '180px';
    canvas.style.width = 'auto';
    canvas.style.height = 'auto';
    host.appendChild(canvas);
  }, [previewItem, code, outputMode, combined.background, single.background]);

  const paperSpec = PAPER_SPECS[sheet.paperId];
  const singleDims = resolveCodeDimensionsPx(code);
  const primaryPresets = STUDIO_PRESETS.slice(0, PRIMARY_PRESET_COUNT);
  const morePresets = STUDIO_PRESETS.slice(PRIMARY_PRESET_COUNT);
  const visiblePresets = showMorePresets ? STUDIO_PRESETS : primaryPresets;

  return (
    <main className="mx-auto w-full max-w-[1380px] px-4 sm:px-6 py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left/Main Column: Presets + Code + Output Format */}
        <div className="space-y-6 lg:col-span-8">
          {/* Presets */}
          <section aria-label="Presets" className="rounded-xl border border-neutral-200 bg-white p-5">
            <h2 className="mb-3.5 text-sm font-semibold text-neutral-950">Presets</h2>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {visiblePresets.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset)}
                    aria-pressed={isSelected}
                    className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-neutral-950 bg-neutral-100'
                        : 'border-neutral-200 bg-white hover:border-neutral-400 hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-base font-semibold text-neutral-950">{preset.title}</span>
                      {isSelected && (
                        <Check className="h-4 w-4 shrink-0 text-neutral-950" aria-hidden="true" />
                      )}
                    </div>
                    <span className="mt-1 font-mono text-[11px] text-neutral-500">{preset.specs}</span>
                  </button>
                );
              })}
            </div>

            {morePresets.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMorePresets((prev) => !prev)}
                aria-expanded={showMorePresets}
                data-testid="presets-more-toggle"
                className="mt-4 flex w-full items-center justify-between border-t border-neutral-100 pt-3 text-base font-medium text-neutral-600 transition-colors hover:text-neutral-950"
              >
                <span>More</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${showMorePresets ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </section>

          {/* Code Format & Size */}
          <section
            aria-label="Code format and size"
            className="rounded-xl border border-neutral-200 bg-white p-5"
          >
            <div className="space-y-5">
              {/* Always visible: Code Format */}
              <div>
                <h2 className="mb-3.5 text-sm font-semibold text-neutral-950">Code Format</h2>

                <div className="max-w-lg">
                  <div
                    role="radiogroup"
                    aria-label="Code symbology"
                    className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1"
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
                          className={`flex flex-col items-center justify-center gap-1.5 rounded-md px-2 py-2.5 text-base font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-neutral-950 shadow-xs'
                              : 'text-neutral-600 hover:text-neutral-950'
                          }`}
                        >
                          {cat.id === 'datamatrix' ? (
                            <DataMatrixLogo className="h-5 w-5 shrink-0" />
                          ) : cat.id === 'qrcode' ? (
                            <QrCode className="h-5 w-5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Barcode className="h-5 w-5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{cat.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Always visible: Code Size slider(s) */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {code.unit === 'mm' ? (
                  <>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label htmlFor="code-width-mm" className="text-xs font-medium text-neutral-600">
                          {square ? 'Code size' : 'Width'}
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
                            className="w-20 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                          />
                          <span className="font-mono text-xs text-neutral-400">mm</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        aria-label={square ? 'Code size in millimeters' : 'Width in millimeters'}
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
                          <label htmlFor="code-height-mm" className="text-xs font-medium text-neutral-600">
                            Height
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
                              className="w-20 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">mm</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          aria-label="Height in millimeters"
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
                        <label htmlFor="code-width-px" className="text-xs font-medium text-neutral-600">
                          {square ? 'Code size' : 'Width'}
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
                            className="w-22 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                          />
                          <span className="font-mono text-xs text-neutral-400">px</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        aria-label={square ? 'Code size in pixels' : 'Width in pixels'}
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
                          <label htmlFor="code-height-px" className="text-xs font-medium text-neutral-600">
                            Height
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
                              className="w-22 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">px</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          aria-label="Height in pixels"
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
              </div>
            </div>

            {/* Expand button: Code Advanced */}
            <button
              type="button"
              onClick={() => setShowCodeAdvanced((prev) => !prev)}
              aria-expanded={showCodeAdvanced}
              data-testid="code-advanced-toggle"
              className="mt-4 flex w-full items-center justify-between border-t border-neutral-100 pt-3 text-base font-medium text-neutral-600 transition-colors hover:text-neutral-950"
            >
              <span>Advanced</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${showCodeAdvanced ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {showCodeAdvanced && (
              <div className="mt-4 space-y-5 border-t border-neutral-100 pt-4">
                {code.category === 'barcode' && (
                  <div className="max-w-xs">
                    <label
                      htmlFor="barcode-subtype"
                      className="mb-1.5 block text-xs font-medium text-neutral-600"
                    >
                      Standard
                    </label>
                    <select
                      id="barcode-subtype"
                      value={code.barcodeSubtype}
                      onChange={(e) =>
                        onChangeCode({ barcodeSubtype: e.target.value as BarcodeSubtype })
                      }
                      className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-base font-medium text-neutral-900 focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
                    >
                      {BARCODE_SUBTYPES.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {code.category === 'qrcode' && (
                  <div className="flex max-w-xs items-center justify-between gap-3">
                    <span className="text-xs font-medium text-neutral-600">Error correction</span>
                    <div className="flex items-center gap-1 rounded-md bg-neutral-100 p-0.5">
                      {(['L', 'M', 'Q', 'H'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => onChangeCode({ ecLevel: lvl })}
                          aria-pressed={code.ecLevel === lvl}
                          className={`rounded px-3 py-1 font-mono text-base font-medium transition-colors ${
                            code.ecLevel === lvl
                              ? 'bg-white text-neutral-950 shadow-xs'
                              : 'text-neutral-600 hover:text-neutral-950'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-neutral-600">
                      Unit & resolution
                    </span>
                    <div className="flex items-center gap-2">
                      <div
                        role="group"
                        aria-label="Measurement unit"
                        className="flex items-center rounded-md bg-neutral-100 p-0.5"
                      >
                        {(['mm', 'px'] as SizeUnit[]).map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => onChangeCode({ unit: u })}
                            aria-pressed={code.unit === u}
                            className={`rounded px-3 py-1 font-mono text-base font-medium transition-colors ${
                              code.unit === u
                                ? 'bg-white text-neutral-950 shadow-xs'
                                : 'text-neutral-500 hover:text-neutral-950'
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
                        className="rounded-md border border-neutral-200 bg-white px-2.5 py-1 font-mono text-base text-neutral-800 focus:border-neutral-900 focus:outline-none"
                      >
                        <option value={150}>150 DPI</option>
                        <option value={300}>300 DPI</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="quiet-zone-mm" className="text-xs font-medium text-neutral-600">
                        Quiet zone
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
                          className="w-20 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                        />
                        <span className="font-mono text-xs text-neutral-400">mm</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label="Quiet zone in millimeters"
                      min={0}
                      max={10}
                      step={0.5}
                      value={Math.min(10, code.quietZoneMm)}
                      onChange={(e) => onChangeCode({ quietZoneMm: Number(e.target.value) })}
                      className="w-full cursor-pointer"
                    />
                  </div>
                </div>

                {/* Caption controls under Code Advanced */}
                <div className="border-t border-neutral-100 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-900">Caption</span>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-neutral-700">
                      <input
                        type="checkbox"
                        checked={code.showLabel}
                        onChange={(e) => onChangeCode({ showLabel: e.target.checked })}
                        className="h-3.5 w-3.5 rounded border-neutral-300"
                      />
                      <span>Show caption</span>
                    </label>
                  </div>

                  {code.showLabel && (
                    <div className="mt-3.5 grid grid-cols-1 gap-5 md:grid-cols-2">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label htmlFor="label-size-pt" className="text-xs font-medium text-neutral-600">
                            Font size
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
                              className="w-20 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">pt</span>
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
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Standalone Output Format Card Block */}
          <section
            aria-label="Output format"
            className="rounded-xl border border-neutral-200 bg-white p-5"
          >
            <h2 className="mb-3.5 text-sm font-semibold text-neutral-950">Output Format</h2>

            <div
              role="radiogroup"
              aria-label="Output layout mode"
              className="mb-5 grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1 max-w-lg"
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
                    className={`rounded-md px-2 sm:px-3 py-2 text-base font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-neutral-950 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>

            {outputMode === 'sheet' && (
              <div>
                {/* Always visible: Paper size (+ Custom dimensions when Custom is selected) */}
                <div className="space-y-4">
                  <div className="max-w-sm">
                    <label
                      htmlFor="paper-format-select"
                      className="mb-1.5 block text-xs font-medium text-neutral-600"
                    >
                      Paper size
                    </label>
                    <select
                      id="paper-format-select"
                      value={sheet.paperId}
                      onChange={(e) => {
                        const nextPaperId = e.target.value as PaperFormatId;
                        if (nextPaperId === 'custom') {
                          const curW = sheet.customWidthMm ?? 100;
                          const curH = sheet.customHeightMm ?? 150;
                          onChangeSheet({
                            paperId: 'custom',
                            customWidthMm: curW,
                            customHeightMm: curH,
                            orientation: curW > curH ? 'landscape' : 'portrait',
                          });
                        } else {
                          onChangeSheet({ paperId: nextPaperId });
                        }
                      }}
                      className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-base font-medium text-neutral-900 focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
                    >
                      {Object.values(PAPER_SPECS).map((spec) => (
                        <option key={spec.id} value={spec.id}>
                          {spec.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {sheet.paperId === 'custom' && (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label
                            htmlFor="sheet-custom-width-mm"
                            className="text-xs font-medium text-neutral-600"
                          >
                            Width
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              id="sheet-custom-width-mm"
                              type="number"
                              min={20}
                              max={1000}
                              step={1}
                              value={sheet.customWidthMm ?? 100}
                              onChange={(e) => {
                                const nextW = Math.min(1000, Math.max(20, Number(e.target.value) || 20));
                                const curH = sheet.customHeightMm ?? 150;
                                onChangeSheet({
                                  customWidthMm: nextW,
                                  orientation: nextW > curH ? 'landscape' : 'portrait',
                                });
                              }}
                              className="w-22 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">mm</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          aria-label="Custom paper width in millimeters"
                          min={20}
                          max={420}
                          step={1}
                          value={Math.min(420, sheet.customWidthMm ?? 100)}
                          onChange={(e) => {
                            const nextW = Number(e.target.value);
                            const curH = sheet.customHeightMm ?? 150;
                            onChangeSheet({
                              customWidthMm: nextW,
                              orientation: nextW > curH ? 'landscape' : 'portrait',
                            });
                          }}
                          className="w-full cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label
                            htmlFor="sheet-custom-height-mm"
                            className="text-xs font-medium text-neutral-600"
                          >
                            Height
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              id="sheet-custom-height-mm"
                              type="number"
                              min={20}
                              max={1000}
                              step={1}
                              value={sheet.customHeightMm ?? 150}
                              onChange={(e) => {
                                const nextH = Math.min(1000, Math.max(20, Number(e.target.value) || 20));
                                const curW = sheet.customWidthMm ?? 100;
                                onChangeSheet({
                                  customHeightMm: nextH,
                                  orientation: curW > nextH ? 'landscape' : 'portrait',
                                });
                              }}
                              className="w-22 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">mm</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          aria-label="Custom paper height in millimeters"
                          min={20}
                          max={420}
                          step={1}
                          value={Math.min(420, sheet.customHeightMm ?? 150)}
                          onChange={(e) => {
                            const nextH = Number(e.target.value);
                            const curW = sheet.customWidthMm ?? 100;
                            onChangeSheet({
                              customHeightMm: nextH,
                              orientation: curW > nextH ? 'landscape' : 'portrait',
                            });
                          }}
                          className="w-full cursor-pointer"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Expand button: Sheet Advanced */}
                <button
                  type="button"
                  onClick={() => setShowOutputAdvanced((prev) => !prev)}
                  aria-expanded={showOutputAdvanced}
                  data-testid="output-advanced-toggle"
                  className="mt-4 flex w-full items-center justify-between border-t border-neutral-100 pt-3 text-base font-medium text-neutral-600 transition-colors hover:text-neutral-950"
                >
                  <span>Advanced</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showOutputAdvanced ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {showOutputAdvanced && (
                  <div className="mt-4 space-y-5 border-t border-neutral-100 pt-4">
                    <div className="max-w-xs">
                      <span className="mb-1.5 block text-xs font-medium text-neutral-600">Orientation</span>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1">
                        {(['portrait', 'landscape'] as PaperOrientation[]).map((orient) => {
                          const isActive =
                            sheet.paperId === 'custom'
                              ? orient === (sheetPlan.paperWidthMm > sheetPlan.paperHeightMm ? 'landscape' : 'portrait')
                              : sheet.orientation === orient;
                          return (
                            <button
                              key={orient}
                              type="button"
                              onClick={() => {
                                if (sheet.paperId === 'custom') {
                                  const curW = sheet.customWidthMm ?? 100;
                                  const curH = sheet.customHeightMm ?? 150;
                                  const shouldSwap =
                                    (orient === 'landscape' && curW < curH) ||
                                    (orient === 'portrait' && curW > curH);
                                  onChangeSheet({
                                    orientation: orient,
                                    customWidthMm: shouldSwap ? curH : curW,
                                    customHeightMm: shouldSwap ? curW : curH,
                                  });
                                } else {
                                  onChangeSheet({ orientation: orient });
                                }
                              }}
                              aria-pressed={isActive}
                              className={`rounded-md py-2 text-base font-medium capitalize transition-colors ${
                                isActive
                                  ? 'bg-white text-neutral-950 shadow-xs'
                                  : 'text-neutral-600 hover:text-neutral-950'
                              }`}
                            >
                              {orient}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label htmlFor="sheet-margin-mm" className="text-xs font-medium text-neutral-600">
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
                              className="w-18 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">mm</span>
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
                          <label htmlFor="sheet-gapx-mm" className="text-xs font-medium text-neutral-600">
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
                              className="w-18 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">mm</span>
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
                          <label htmlFor="sheet-gapy-mm" className="text-xs font-medium text-neutral-600">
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
                              className="w-18 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">mm</span>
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
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-neutral-700">
                        <input
                          type="checkbox"
                          checked={sheet.showCutGuides}
                          onChange={(e) => onChangeSheet({ showCutGuides: e.target.checked })}
                          className="h-3.5 w-3.5 rounded border-neutral-300"
                        />
                        <span>Cut guides</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-neutral-700">
                        <input
                          type="checkbox"
                          checked={sheet.centerGrid}
                          onChange={(e) => onChangeSheet({ centerGrid: e.target.checked })}
                          className="h-3.5 w-3.5 rounded border-neutral-300"
                        />
                        <span>Center grid</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {outputMode === 'combined' && (
              <div>
                <div className="max-w-sm">
                  <span className="mb-1.5 block text-xs font-medium text-neutral-600">Format</span>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1">
                    {(['png', 'jpg', 'svg'] as ExportImageFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() =>
                          onChangeCombined({
                            format: fmt,
                            ...(fmt === 'jpg' ? { background: 'white' } : {}),
                          })
                        }
                        aria-pressed={combined.format === fmt}
                        className={`rounded-md py-2 font-mono text-base font-medium uppercase transition-colors ${
                          combined.format === fmt
                            ? 'bg-white text-neutral-950 shadow-xs'
                            : 'text-neutral-600 hover:text-neutral-950'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOutputAdvanced((prev) => !prev)}
                  aria-expanded={showOutputAdvanced}
                  data-testid="output-advanced-toggle"
                  className="mt-4 flex w-full items-center justify-between border-t border-neutral-100 pt-3 text-base font-medium text-neutral-600 transition-colors hover:text-neutral-950"
                >
                  <span>Advanced</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showOutputAdvanced ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {showOutputAdvanced && (
                  <div className="mt-4 space-y-5 border-t border-neutral-100 pt-4">
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label htmlFor="combined-cols" className="text-xs font-medium text-neutral-600">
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
                              className="w-18 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-[11px] text-neutral-400">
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
                          <label htmlFor="combined-gap" className="text-xs font-medium text-neutral-600">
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
                              className="w-18 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">px</span>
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
                          <label htmlFor="combined-pad" className="text-xs font-medium text-neutral-600">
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
                              className="w-18 rounded-md border border-neutral-200 px-2 py-1 text-right font-mono text-base tabular-nums text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <span className="font-mono text-xs text-neutral-400">px</span>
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
                      <span className="mb-1.5 block text-xs font-medium text-neutral-600">Background</span>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1">
                        {(['white', 'transparent'] as BackgroundStyle[]).map((bg) => {
                          const disabled = bg === 'transparent' && combined.format === 'jpg';
                          const active =
                            (combined.format === 'jpg' ? 'white' : combined.background) === bg;
                          return (
                            <button
                              key={bg}
                              type="button"
                              disabled={disabled}
                              onClick={() => onChangeCombined({ background: bg })}
                              aria-pressed={active}
                              className={`rounded-md py-2 text-base font-medium capitalize transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                active
                                  ? 'bg-white text-neutral-950 shadow-xs'
                                  : 'text-neutral-600 hover:text-neutral-950'
                              }`}
                            >
                              {bg}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {outputMode === 'single' && (
              <div>
                <div className="max-w-sm">
                  <span className="mb-1.5 block text-xs font-medium text-neutral-600">Format</span>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1">
                    {(['png', 'jpg', 'svg'] as ExportImageFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() =>
                          onChangeSingle({
                            format: fmt,
                            ...(fmt === 'jpg' ? { background: 'white' } : {}),
                          })
                        }
                        aria-pressed={single.format === fmt}
                        className={`rounded-md py-2 font-mono text-base font-medium uppercase transition-colors ${
                          single.format === fmt
                            ? 'bg-white text-neutral-950 shadow-xs'
                            : 'text-neutral-600 hover:text-neutral-950'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOutputAdvanced((prev) => !prev)}
                  aria-expanded={showOutputAdvanced}
                  data-testid="output-advanced-toggle"
                  className="mt-4 flex w-full items-center justify-between border-t border-neutral-100 pt-3 text-base font-medium text-neutral-600 transition-colors hover:text-neutral-950"
                >
                  <span>Advanced</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showOutputAdvanced ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {showOutputAdvanced && (
                  <div className="mt-4 border-t border-neutral-100 pt-4">
                    <div className="max-w-xs">
                      <span className="mb-1.5 block text-xs font-medium text-neutral-600">Background</span>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1">
                        {(['white', 'transparent'] as BackgroundStyle[]).map((bg) => {
                          const disabled = bg === 'transparent' && single.format === 'jpg';
                          const active =
                            (single.format === 'jpg' ? 'white' : single.background) === bg;
                          return (
                            <button
                              key={bg}
                              type="button"
                              disabled={disabled}
                              onClick={() => onChangeSingle({ background: bg })}
                              aria-pressed={active}
                              className={`rounded-md py-2 text-base font-medium capitalize transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                active
                                  ? 'bg-white text-neutral-950 shadow-xs'
                                  : 'text-neutral-600 hover:text-neutral-950'
                              }`}
                            >
                              {bg}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Column: Live Single-Code Specimen & Output Geometry */}
        <aside
          aria-label="Live configuration summary"
          className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-4 lg:sticky lg:top-20"
        >
          <h2 className="mb-3 text-sm font-semibold text-neutral-950">Preview</h2>

          <div
            ref={samplePreviewRef}
            className="flex min-h-[170px] items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 p-4"
          />

          <p className="mt-2.5 text-center font-mono text-xs text-neutral-500 tabular-nums">
            {code.unit === 'mm'
              ? `${code.widthMm} × ${square ? code.widthMm : code.heightMm} mm`
              : `${code.widthPx} × ${square ? code.widthPx : code.heightPx} px`}
          </p>

          <dl className="mt-3 divide-y divide-neutral-100 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-neutral-500">Codes</dt>
              <dd className="font-mono font-medium text-neutral-950 tabular-nums">
                {items.length}
                {errorCount > 0 && (
                  <button
                    type="button"
                    onClick={onGoToData}
                    className="ml-2 font-sans font-semibold text-neutral-950 underline hover:no-underline"
                  >
                    ({errorCount} err)
                  </button>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-neutral-500">Output</dt>
              <dd className="font-medium text-neutral-950">
                {outputMode === 'sheet'
                  ? sheet.paperId === 'custom'
                    ? `Custom · ${sheetPlan.paperWidthMm} × ${sheetPlan.paperHeightMm} mm`
                    : `${paperSpec.shortLabel} ${sheet.orientation === 'landscape' ? 'Landscape' : 'Portrait'}`
                  : outputMode === 'combined'
                    ? `One image (${combined.format.toUpperCase()})`
                    : `Per code (${single.format.toUpperCase()})`}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-neutral-500">Layout</dt>
              <dd className="font-mono text-neutral-950 tabular-nums">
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

      <div className="no-print pointer-events-none sticky bottom-[50px] z-20 mt-6 flex w-full justify-center">
        <button
          type="button"
          onClick={onNext}
          data-testid="settings-next-btn"
          className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-lg bg-neutral-950 px-6 text-base font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.24)] transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
        >
          <span>Next</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}
