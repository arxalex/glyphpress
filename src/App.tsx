import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DataMatrixLogo } from './components/DataMatrixLogo';
import { DataSectionView } from './components/DataSectionView';
import { PreviewCanvas } from './components/PreviewCanvas';
import { SettingsSectionView } from './components/SettingsSectionView';
import { TopBar } from './components/TopBar';
import type {
  AppView,
  BackgroundStyle,
  BatchItem,
  CodeSettings,
  CombinedSettings,
  ExportImageFormat,
  InputMode,
  OutputMode,
  ParsedCsvData,
  PresetConfig,
  SheetSettings,
} from './types/batch';
import {
  extractItemsFromCsv,
  parseCsvString,
  parseMultilineText,
} from './utils/batchParser';
import {
  exportAllSingleZip,
  exportCombinedImage,
  exportSheetPdf,
  exportSingleItem,
} from './utils/exportEngine';
import {
  computeCombinedLayout,
  computeSheetLayout,
  validateValueForSymbology,
} from './utils/layoutEngine';

const DEFAULT_CODE_SETTINGS: CodeSettings = {
  category: 'datamatrix',
  barcodeSubtype: 'code128',
  unit: 'mm',
  dpi: 300,
  widthMm: 30,
  heightMm: 18,
  widthPx: 260,
  heightPx: 120,
  quietZoneMm: 2,
  showLabel: true,
  labelFontSizePt: 8,
  ecLevel: 'M',
};

const DEFAULT_SHEET_SETTINGS: SheetSettings = {
  paperId: 'a4',
  orientation: 'portrait',
  customWidthMm: 100,
  customHeightMm: 150,
  marginMm: 12,
  gapXMm: 6,
  gapYMm: 6,
  showCutGuides: true,
  centerGrid: true,
};

const DEFAULT_COMBINED_SETTINGS: CombinedSettings = {
  columns: 4,
  gapPx: 20,
  paddingPx: 28,
  background: 'white',
  format: 'png',
};

const DEFAULT_SINGLE_SETTINGS: { format: ExportImageFormat; background: BackgroundStyle } = {
  format: 'png',
  background: 'white',
};

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('data');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  // Input state (starts empty — no preloaded data)
  const [inputMode, setInputMode] = useState<InputMode>('text');
  const [rawText, setRawText] = useState<string>('');
  const [deduplicate, setDeduplicate] = useState<boolean>(false);

  const [csvData, setCsvData] = useState<ParsedCsvData | null>(null);
  const [csvHasHeader, setCsvHasHeader] = useState<boolean>(true);
  const [csvValueCol, setCsvValueCol] = useState<number>(0);
  const [csvLabelCol, setCsvLabelCol] = useState<number | null>(null);

  // Format & output state
  const [code, setCode] = useState<CodeSettings>(DEFAULT_CODE_SETTINGS);
  const [outputMode, setOutputMode] = useState<OutputMode>('sheet');
  const [sheet, setSheet] = useState<SheetSettings>(DEFAULT_SHEET_SETTINGS);
  const [combined, setCombined] = useState<CombinedSettings>(DEFAULT_COMBINED_SETTINGS);
  const [single, setSingle] = useState(DEFAULT_SINGLE_SETTINGS);
  const [currentPage, setCurrentPage] = useState<number>(0);

  // Export feedback state
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgressText, setExportProgressText] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 3500);
  }, []);

  useEffect(() => {
    const canonicalHref = window.location.origin + window.location.pathname;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalHref;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonicalHref;

    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Derive active batch items strictly from the currently active input source
  const items: BatchItem[] = useMemo(() => {
    if (inputMode === 'csv') {
      if (!csvData) return [];
      return extractItemsFromCsv(csvData, {
        hasHeader: csvHasHeader,
        valueColumnIndex: csvValueCol,
        labelColumnIndex: csvLabelCol,
        deduplicate,
      });
    }
    return parseMultilineText(rawText, { trimLines: true, deduplicate });
  }, [inputMode, rawText, csvData, csvHasHeader, csvValueCol, csvLabelCol, deduplicate]);

  // Count encoding validation errors for the selected symbology
  const errorCount = useMemo(() => {
    let count = 0;
    for (const item of items) {
      if (validateValueForSymbology(item.value, code.category, code.barcodeSubtype)) {
        count++;
      }
    }
    return count;
  }, [items, code.category, code.barcodeSubtype]);

  // Compute sheet and combined layout plans
  const sheetPlan = useMemo(
    () => computeSheetLayout(items, code, sheet),
    [items, code, sheet]
  );

  const combinedPlan = useMemo(
    () => computeCombinedLayout(items, code, combined),
    [items, code, combined]
  );

  useEffect(() => {
    if (currentPage >= sheetPlan.totalPages) {
      setCurrentPage(Math.max(0, sheetPlan.totalPages - 1));
    }
  }, [currentPage, sheetPlan.totalPages]);

  const handleLoadCsvText = useCallback(
    (content: string, fileName: string) => {
      const parsed = parseCsvString(content, fileName);
      setCsvData(parsed);
      setCsvHasHeader(parsed.rows.length > 1);
      setCsvValueCol(0);
      setCsvLabelCol(parsed.headers.length > 1 ? 1 : null);
      setInputMode('csv');
      setCurrentPage(0);
      const count = Math.max(0, parsed.rows.length - (parsed.rows.length > 1 ? 1 : 0));
      showNotice(`Loaded ${fileName} (${count} rows)`);
    },
    [showNotice]
  );

  const handleClearCsv = useCallback(() => {
    setCsvData(null);
    setCsvValueCol(0);
    setCsvLabelCol(null);
  }, []);

  const handleRemoveItem = useCallback(
    (itemIndex: number) => {
      if (inputMode === 'csv' && csvData) {
        const startRow = csvHasHeader && csvData.rows.length > 1 ? 1 : 0;
        const target = items[itemIndex];
        if (!target) return;
        let seenValid = 0;
        const nextRows = csvData.rows.filter((row, rowIdx) => {
          if (rowIdx < startRow) return true;
          const val = (row[csvValueCol] ?? '').trim();
          if (!val) return true;
          const isMatch = seenValid === itemIndex;
          seenValid++;
          return !isMatch;
        });
        setCsvData({ ...csvData, rows: nextRows });
      } else {
        const lines = rawText.replace(/\r\n/g, '\n').split('\n');
        let seenValid = 0;
        const nextLines = lines.filter((line) => {
          if (!line.trim()) return true;
          const isMatch = seenValid === itemIndex;
          seenValid++;
          return !isMatch;
        });
        setRawText(nextLines.join('\n'));
      }
    },
    [inputMode, csvData, csvHasHeader, csvValueCol, items, rawText]
  );

  const handleApplyPreset = useCallback(
    (preset: PresetConfig) => {
      setActivePresetId(preset.id);
      setOutputMode(preset.outputMode);
      setCode((prev) => ({ ...prev, ...preset.code }));
      if (preset.sheet) {
        setSheet((prev) => ({ ...prev, ...preset.sheet }));
      }
      if (preset.combined) {
        setCombined((prev) => ({ ...prev, ...preset.combined }));
      }
      if (preset.single) {
        setSingle((prev) => ({ ...prev, ...preset.single }));
      }
      setCurrentPage(0);
      showNotice(`Applied preset: ${preset.title}`);
    },
    [showNotice]
  );

  const handlePrimaryExport = useCallback(async () => {
    if (items.length === 0 || isExporting) return;
    setIsExporting(true);
    setExportProgressText('Preparing…');
    try {
      if (outputMode === 'sheet') {
        await exportSheetPdf(sheetPlan, code, sheet);
        showNotice(`Exported ${sheetPlan.totalPages}-page PDF sheet`);
      } else if (outputMode === 'combined') {
        await exportCombinedImage(combinedPlan, code, combined, combined.format);
        showNotice(`Downloaded combined ${combined.format.toUpperCase()} image`);
      } else if (items.length === 1) {
        await exportSingleItem(items[0], code, single.format, single.background);
        showNotice(`Downloaded ${single.format.toUpperCase()} image`);
      } else {
        await exportAllSingleZip(
          items,
          code,
          single.format,
          single.background,
          (done, total) => setExportProgressText(`${done}/${total}`)
        );
        showNotice(`Downloaded ZIP with ${items.length} ${single.format.toUpperCase()} files`);
      }
    } catch {
      showNotice('Export failed — please check batch values and try again.');
    } finally {
      setIsExporting(false);
      setExportProgressText(null);
    }
  }, [items, isExporting, outputMode, sheetPlan, code, sheet, combinedPlan, combined, single, showNotice]);

  const handleDownloadSingleItem = useCallback(
    async (item: BatchItem, format: ExportImageFormat) => {
      await exportSingleItem(item, code, format, single.background);
      showNotice(`Downloaded ${item.value}.${format}`);
    },
    [code, single.background, showNotice]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F5] pt-14 text-[#111111]">
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
      />

      <h1 className="sr-only">
        GlyphPress — Batch Data Matrix, QR Code, and Barcode Generator
      </h1>

      <div className="flex flex-1 flex-col">

      {activeView === 'data' && (
        <DataSectionView
          inputMode={inputMode}
          onChangeInputMode={setInputMode}
          rawText={rawText}
          onChangeRawText={(text) => {
            setRawText(text);
            setCurrentPage(0);
          }}
          deduplicate={deduplicate}
          onChangeDeduplicate={setDeduplicate}
          csvData={csvData}
          onLoadCsvText={handleLoadCsvText}
          onClearCsv={handleClearCsv}
          csvHasHeader={csvHasHeader}
          onChangeCsvHasHeader={setCsvHasHeader}
          csvValueCol={csvValueCol}
          onChangeCsvValueCol={setCsvValueCol}
          csvLabelCol={csvLabelCol}
          onChangeCsvLabelCol={setCsvLabelCol}
          items={items}
          code={code}
          singleFormat={single.format}
          onRemoveItem={handleRemoveItem}
          onDownloadItem={handleDownloadSingleItem}
          onNext={() => {
            setActiveView('settings');
            window.scrollTo({ top: 0 });
          }}
        />
      )}

      {activeView === 'settings' && (
        <SettingsSectionView
          items={items}
          errorCount={errorCount}
          activePresetId={activePresetId}
          onApplyPreset={handleApplyPreset}
          code={code}
          onChangeCode={(patch) => {
            setActivePresetId(null);
            setCode((prev) => ({ ...prev, ...patch }));
          }}
          outputMode={outputMode}
          onChangeOutputMode={(mode) => {
            setActivePresetId(null);
            setOutputMode(mode);
          }}
          sheet={sheet}
          onChangeSheet={(patch) => {
            setActivePresetId(null);
            setSheet((prev) => ({ ...prev, ...patch }));
          }}
          sheetPlan={sheetPlan}
          combined={combined}
          onChangeCombined={(patch) => {
            setActivePresetId(null);
            setCombined((prev) => ({ ...prev, ...patch }));
          }}
          combinedPlan={combinedPlan}
          single={single}
          onChangeSingle={(patch) => {
            setActivePresetId(null);
            setSingle((prev) => ({ ...prev, ...patch }));
          }}
          onGoToData={() => setActiveView('data')}
          onNext={() => {
            setActiveView('preview');
            window.scrollTo({ top: 0 });
          }}
        />
      )}

      {activeView === 'preview' && (
        <main className="flex flex-1 flex-col">
          <PreviewCanvas
            items={items}
            errorCount={errorCount}
            outputMode={outputMode}
            code={code}
            sheet={sheet}
            sheetPlan={sheetPlan}
            combined={combined}
            combinedPlan={combinedPlan}
            single={single}
            currentPage={currentPage}
            onChangePage={setCurrentPage}
            onOpenData={() => setActiveView('data')}
            onOpenSettings={() => setActiveView('settings')}
            onPrimaryExport={handlePrimaryExport}
            onDownloadSingleItem={handleDownloadSingleItem}
            isExporting={isExporting}
            exportProgressText={exportProgressText}
          />
        </main>
      )}
      </div>

      <footer className="no-print border-t border-neutral-200 bg-white">
        <div className="mx-auto flex w-full max-w-[1380px] flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-start gap-3">
            <DataMatrixLogo className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-neutral-950">GlyphPress</p>
              <p className="max-w-xl text-xs leading-relaxed text-neutral-500">
                Free browser-based batch generator for Data Matrix, QR codes, and 1D barcodes from
                CSV files or text lists—export to A4/A5 PDF sheets, combined PNG/SVG, or ZIP.
              </p>
            </div>
          </div>

          <a
            href="https://arxalex.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-xs text-neutral-500 transition-colors hover:text-neutral-950 whitespace-nowrap sm:self-center"
          >
            arxalex.com
          </a>
        </div>
      </footer>

      {/* Subtle transient feedback banner */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-4 right-4 z-40 rounded-lg border border-neutral-800 bg-neutral-950 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
