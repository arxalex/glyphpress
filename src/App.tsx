import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { renderSheetPageCanvas } from './utils/barcodeRenderer';
import {
  extractItemsFromCsv,
  parseCsvString,
  parseMultilineText,
  SAMPLE_BATCHES,
  SAMPLE_CSV_CONTENT,
} from './utils/batchParser';
import {
  exportAllSingleZip,
  exportCombinedImage,
  exportSheetPdf,
  exportSheetPngs,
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
};

const DEFAULT_SINGLE_SETTINGS: { format: ExportImageFormat; background: BackgroundStyle } = {
  format: 'png',
  background: 'white',
};

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('data');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  // Input state
  const [inputMode, setInputMode] = useState<InputMode>('text');
  const [rawText, setRawText] = useState<string>(SAMPLE_BATCHES.serials.text);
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
  const [printDataUrls, setPrintDataUrls] = useState<string[]>([]);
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
        await exportCombinedImage(combinedPlan, code, combined, 'png');
        showNotice('Downloaded combined PNG image');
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

  const handleSecondaryExportPng = useCallback(async () => {
    if (items.length === 0 || isExporting) return;
    setIsExporting(true);
    setExportProgressText('Rendering PNG…');
    try {
      await exportSheetPngs(sheetPlan, code, sheet);
      showNotice(
        sheetPlan.totalPages > 1
          ? `Downloaded ZIP with ${sheetPlan.totalPages} PNG sheets`
          : 'Downloaded PNG sheet'
      );
    } finally {
      setIsExporting(false);
      setExportProgressText(null);
    }
  }, [items.length, isExporting, sheetPlan, code, sheet, showNotice]);

  const handleSecondaryExportSvg = useCallback(async () => {
    if (items.length === 0 || isExporting) return;
    setIsExporting(true);
    setExportProgressText('Building SVG…');
    try {
      await exportCombinedImage(combinedPlan, code, combined, 'svg');
      showNotice('Downloaded combined SVG image');
    } finally {
      setIsExporting(false);
      setExportProgressText(null);
    }
  }, [items.length, isExporting, combinedPlan, code, combined, showNotice]);

  const handleDownloadSingleItem = useCallback(
    async (item: BatchItem, format: ExportImageFormat) => {
      await exportSingleItem(item, code, format, single.background);
      showNotice(`Downloaded ${item.value}.${format}`);
    },
    [code, single.background, showNotice]
  );

  const handlePrintSheets = useCallback(() => {
    if (items.length === 0) return;
    const urls: string[] = [];
    const printDpi = Math.min(200, code.dpi);
    for (let p = 0; p < sheetPlan.totalPages; p++) {
      const canvas = renderSheetPageCanvas(sheetPlan, p, code, sheet, printDpi);
      urls.push(canvas.toDataURL('image/png'));
    }
    setPrintDataUrls(urls);
    window.setTimeout(() => {
      window.print();
    }, 120);
  }, [items.length, sheetPlan, code, sheet]);

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0F172A]">
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        itemCount={items.length}
        errorCount={errorCount}
        outputMode={outputMode}
        singleFormat={single.format}
        isExporting={isExporting}
        exportProgressText={exportProgressText}
        onPrimaryExport={handlePrimaryExport}
      />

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
        />
      )}

      {activeView === 'preview' && (
        <main className="flex flex-col">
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
            onLoadSample={() => {
              if (inputMode === 'csv') {
                handleLoadCsvText(SAMPLE_CSV_CONTENT, 'warehouse_inventory.csv');
              } else {
                setInputMode('text');
                setRawText(SAMPLE_BATCHES.serials.text);
              }
            }}
            onOpenData={() => setActiveView('data')}
            onOpenSettings={() => setActiveView('settings')}
            onDownloadSingleItem={handleDownloadSingleItem}
            onSecondaryExportPng={handleSecondaryExportPng}
            onSecondaryExportSvg={handleSecondaryExportSvg}
            onPrintSheets={handlePrintSheets}
            isExporting={isExporting}
          />
        </main>
      )}

      {/* Subtle transient feedback banner */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-4 right-4 z-40 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {notice}
        </div>
      )}

      {/* Print-only sheets container */}
      {printDataUrls.length > 0 && (
        <div className="hidden print:block">
          {printDataUrls.map((src, idx) => (
            <div
              key={idx}
              style={{ pageBreakAfter: idx < printDataUrls.length - 1 ? 'always' : 'auto' }}
            >
              <img
                src={src}
                alt={`Print sheet page ${idx + 1}`}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
