import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BatchItem,
  CodeSettings,
  ExportImageFormat,
  InputMode,
  ParsedCsvData,
} from '../types/batch';
import { renderRawSymbolCanvas } from '../utils/barcodeRenderer';
import { SAMPLE_BATCHES, SAMPLE_CSV_CONTENT } from '../utils/batchParser';
import { validateValueForSymbology } from '../utils/layoutEngine';

interface DataSectionViewProps {
  inputMode: InputMode;
  onChangeInputMode: (mode: InputMode) => void;
  rawText: string;
  onChangeRawText: (text: string) => void;
  deduplicate: boolean;
  onChangeDeduplicate: (val: boolean) => void;
  csvData: ParsedCsvData | null;
  onLoadCsvText: (content: string, fileName: string) => void;
  onClearCsv: () => void;
  csvHasHeader: boolean;
  onChangeCsvHasHeader: (val: boolean) => void;
  csvValueCol: number;
  onChangeCsvValueCol: (col: number) => void;
  csvLabelCol: number | null;
  onChangeCsvLabelCol: (col: number | null) => void;
  items: BatchItem[];
  code: CodeSettings;
  singleFormat: ExportImageFormat;
  onRemoveItem: (index: number) => void;
  onDownloadItem: (item: BatchItem, format: ExportImageFormat) => void;
}

function MiniSymbolThumb({ value, code }: { value: string; code: CodeSettings }) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = '';
    const res = renderRawSymbolCanvas(value, code);
    if (!res.canvas) return;
    const clone = document.createElement('canvas');
    clone.width = res.canvas.width;
    clone.height = res.canvas.height;
    const ctx = clone.getContext('2d');
    ctx?.drawImage(res.canvas, 0, 0);
    clone.style.maxHeight = '28px';
    clone.style.maxWidth = '68px';
    clone.style.width = 'auto';
    clone.style.height = 'auto';
    host.appendChild(clone);
  }, [value, code]);

  return <div ref={hostRef} className="flex h-8 w-18 items-center justify-center" />;
}

export function DataSectionView({
  inputMode,
  onChangeInputMode,
  rawText,
  onChangeRawText,
  deduplicate,
  onChangeDeduplicate,
  csvData,
  onLoadCsvText,
  onClearCsv,
  csvHasHeader,
  onChangeCsvHasHeader,
  csvValueCol,
  onChangeCsvValueCol,
  csvLabelCol,
  onChangeCsvLabelCol,
  items,
  code,
  singleFormat,
  onRemoveItem,
  onDownloadItem,
}: DataSectionViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'valid' | 'error'>('all');

  const annotated = useMemo(() => {
    return items.map((item) => ({
      item,
      error: validateValueForSymbology(item.value, code.category, code.barcodeSubtype),
    }));
  }, [items, code.category, code.barcodeSubtype]);

  const errorCount = useMemo(
    () => annotated.filter((entry) => entry.error !== null).length,
    [annotated]
  );

  const validCount = items.length - errorCount;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return annotated.filter(({ item, error }) => {
      if (statusFilter === 'valid' && error) return false;
      if (statusFilter === 'error' && !error) return false;
      if (!q) return true;
      return (
        item.value.toLowerCase().includes(q) ||
        (item.label && item.label.toLowerCase().includes(q))
      );
    });
  }, [annotated, query, statusFilter]);

  const handleFileSelected = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoadCsvText(reader.result, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelected(file);
      e.target.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelected(file);
  };

  const formatName =
    code.category === 'datamatrix'
      ? 'Data Matrix'
      : code.category === 'qrcode'
        ? 'QR Code'
        : code.barcodeSubtype.toUpperCase();

  return (
    <main className="mx-auto max-w-[1380px] px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-6">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Batch Data</h1>
        <p className="mt-1 text-sm text-slate-600 tabular-nums">
          Paste one code per line or upload a CSV file, then verify valid entries before formatting.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Paste Text or Upload CSV */}
        <section
          aria-label="Input source"
          className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Input Source</h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {items.length} {items.length === 1 ? 'code' : 'codes'}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Input method"
            className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
          >
            {(
              [
                { id: 'text', label: 'Paste Text' },
                { id: 'csv', label: 'Upload CSV' },
              ] as Array<{ id: InputMode; label: string }>
            ).map((tab) => {
              const active = inputMode === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => onChangeInputMode(tab.id)}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {inputMode === 'text' ? (
            <div>
              <label
                htmlFor="batch-text-input"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                New line = new code
              </label>
              <textarea
                id="batch-text-input"
                value={rawText}
                onChange={(e) => onChangeRawText(e.target.value)}
                rows={13}
                spellCheck={false}
                placeholder={'Paste numbers or text here...\nEach new line becomes a separate code'}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 py-7 text-center transition-colors hover:border-slate-400"
              >
                <input
                  ref={fileInputRef}
                  id="csv-file-input"
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/plain"
                  onChange={handleFileInputChange}
                  className="hidden"
                  aria-hidden="true"
                  tabIndex={-1}
                />
                <Upload className="mx-auto mb-2.5 h-6 w-6 text-slate-400" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-800">
                  Drop a CSV, TSV, or TXT file here
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Supports multi-column spreadsheets with selectable code and caption columns
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Choose CSV File
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadCsvText(SAMPLE_CSV_CONTENT, 'warehouse_inventory.csv')}
                    className="rounded-lg px-3 py-2 text-xs font-medium text-[#1D4ED8] hover:bg-[#1D4ED8]/5 whitespace-nowrap"
                  >
                    Load sample CSV
                  </button>
                </div>
              </div>

              {csvData && (
                <div className="space-y-3.5 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                      <span className="truncate font-mono text-xs font-semibold text-slate-800">
                        {csvData.fileName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onClearCsv}
                      aria-label="Remove CSV file"
                      className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={csvHasHeader}
                      onChange={(e) => onChangeCsvHasHeader(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    <span>First row contains column headers</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="csv-value-col"
                        className="mb-1 block text-xs font-medium text-slate-600"
                      >
                        Code column
                      </label>
                      <select
                        id="csv-value-col"
                        value={csvValueCol}
                        onChange={(e) => onChangeCsvValueCol(Number(e.target.value))}
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                      >
                        {csvData.headers.map((header, idx) => (
                          <option key={idx} value={idx}>
                            {csvHasHeader ? header : `Column ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="csv-label-col"
                        className="mb-1 block text-xs font-medium text-slate-600"
                      >
                        Caption column
                      </label>
                      <select
                        id="csv-label-col"
                        value={csvLabelCol === null ? '' : String(csvLabelCol)}
                        onChange={(e) =>
                          onChangeCsvLabelCol(e.target.value === '' ? null : Number(e.target.value))
                        }
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                      >
                        <option value="">Same as code</option>
                        {csvData.headers.map((header, idx) => (
                          <option key={idx} value={idx}>
                            {csvHasHeader ? header : `Column ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <label className="mt-4 flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={deduplicate}
              onChange={(e) => onChangeDeduplicate(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
            />
            <span>Remove duplicate values automatically</span>
          </label>
        </section>

        {/* Right Column: Live Parsed Queue + Validation (Valid / Errors) */}
        <section
          aria-label="Parsed codes and validation"
          className="rounded-xl border border-slate-200 bg-white lg:col-span-7 overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Parsed Entries &amp; Validation</h2>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                Format: {formatName} · {validCount} valid ·{' '}
                <span className={errorCount > 0 ? 'font-medium text-red-600' : ''}>
                  {errorCount} {errorCount === 1 ? 'error' : 'errors'}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter codes..."
                  aria-label="Filter batch codes"
                  className="w-44 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>

              <div
                role="group"
                aria-label="Filter by validation status"
                className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5"
              >
                {(
                  [
                    { id: 'all', label: `All (${items.length})` },
                    { id: 'valid', label: `Valid (${validCount})` },
                    { id: 'error', label: `Errors (${errorCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                      statusFilter === f.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-slate-800">No entries loaded yet</p>
              <p className="mt-1 text-xs text-slate-500">
                {inputMode === 'csv'
                  ? 'Upload a CSV file or load the sample CSV on the left to populate your batch.'
                  : 'Paste one code per line on the left or load a sample dataset.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (inputMode === 'csv') {
                    onLoadCsvText(SAMPLE_CSV_CONTENT, 'warehouse_inventory.csv');
                  } else {
                    onChangeRawText(SAMPLE_BATCHES.serials.text);
                  }
                }}
                className="mt-4 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
              >
                {inputMode === 'csv' ? 'Load sample CSV' : 'Load sample batch'}
              </button>
            </div>
          ) : (
            <div className="max-h-[540px] overflow-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50">
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="w-12 px-4 py-2.5">#</th>
                    <th className="w-24 px-3 py-2.5">Code</th>
                    <th className="px-3 py-2.5">Value &amp; Caption</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="w-24 px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map(({ item, error }) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                        {String(item.index + 1).padStart(3, '0')}
                      </td>
                      <td className="px-3 py-2">
                        {error ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <MiniSymbolThumb value={item.value} code={code} />
                        )}
                      </td>
                      <td className="max-w-[240px] px-3 py-2.5">
                        <p className="truncate font-mono text-xs font-medium text-slate-900" title={item.value}>
                          {item.value}
                        </p>
                        {item.label && item.label !== item.value && (
                          <p className="truncate text-[11px] text-slate-500" title={item.label}>
                            {item.label}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        {error ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-red-700">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{error}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Valid</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={Boolean(error)}
                            onClick={() => onDownloadItem(item, singleFormat)}
                            aria-label={`Download ${item.value}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.index)}
                            aria-label={`Remove ${item.value}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                        No matching entries found for the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
