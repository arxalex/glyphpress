import { useEffect, useMemo, useRef, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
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
  onNext: () => void;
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
  onNext,
}: DataSectionViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const showNextButton = items.length > 0;

  const annotated = useMemo(() => {
    return items.map((item) => ({
      item,
      error: validateValueForSymbology(item.value, code.category, code.barcodeSubtype),
    }));
  }, [items, code.category, code.barcodeSubtype]);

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

  return (
    <main className="mx-auto w-full max-w-[1380px] px-4 sm:px-6 py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Paste Text or Upload CSV */}
        <section
          aria-label="Input source"
          className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-5"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-neutral-950">Input</h2>
            <span className="font-mono text-xs text-neutral-500 tabular-nums">
              {items.length}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Input method"
            className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1"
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
                  className={`rounded-md px-3 py-2 text-base font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-950'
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
                className="mb-1.5 block text-xs font-medium text-neutral-600"
              >
                One per line
              </label>
              <textarea
                id="batch-text-input"
                value={rawText}
                onChange={(e) => onChangeRawText(e.target.value)}
                rows={13}
                spellCheck={false}
                placeholder={'Paste values here...\nOne per line'}
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-3 font-mono text-base leading-relaxed text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50 px-5 py-8 text-center transition-colors hover:border-neutral-400"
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
                <Upload className="mx-auto mb-2.5 h-5 w-5 text-neutral-400" aria-hidden="true" />
                <p className="text-sm font-medium text-neutral-800">Drop CSV, TSV, or TXT</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 rounded-lg bg-neutral-950 px-4 py-2.5 text-base font-medium text-white hover:bg-neutral-800 whitespace-nowrap"
                >
                  Choose file
                </button>
              </div>

              {csvData && (
                <div className="space-y-3.5 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
                      <span className="truncate font-mono text-xs font-semibold text-neutral-900">
                        {csvData.fileName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onClearCsv}
                      aria-label="Remove CSV file"
                      className="rounded p-1 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-900"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-neutral-700">
                    <input
                      type="checkbox"
                      checked={csvHasHeader}
                      onChange={(e) => onChangeCsvHasHeader(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-neutral-300"
                    />
                    <span>Header row</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="csv-value-col"
                        className="mb-1 block text-xs font-medium text-neutral-600"
                      >
                        Code column
                      </label>
                      <select
                        id="csv-value-col"
                        value={csvValueCol}
                        onChange={(e) => onChangeCsvValueCol(Number(e.target.value))}
                        className="w-full rounded-md border border-neutral-200 bg-white px-2.5 py-2 text-base text-neutral-900 focus:border-neutral-900 focus:outline-none"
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
                        className="mb-1 block text-xs font-medium text-neutral-600"
                      >
                        Caption column
                      </label>
                      <select
                        id="csv-label-col"
                        value={csvLabelCol === null ? '' : String(csvLabelCol)}
                        onChange={(e) =>
                          onChangeCsvLabelCol(e.target.value === '' ? null : Number(e.target.value))
                        }
                        className="w-full rounded-md border border-neutral-200 bg-white px-2.5 py-2 text-base text-neutral-900 focus:border-neutral-900 focus:outline-none"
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

          <label className="mt-4 flex items-center gap-2 text-xs text-neutral-600">
            <input
              type="checkbox"
              checked={deduplicate}
              onChange={(e) => onChangeDeduplicate(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-neutral-300"
            />
            <span>Remove duplicates</span>
          </label>
        </section>

        {/* Right Column: Clean Entries List */}
        <section
          aria-label="Parsed entries"
          className="rounded-xl border border-neutral-200 bg-white lg:col-span-7 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-neutral-950">Entries</h2>
            <span className="font-mono text-xs text-neutral-500 tabular-nums">
              {items.length}
            </span>
          </div>

          {items.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm text-neutral-500">No entries</p>
            </div>
          ) : (
            <div className="max-h-[540px] overflow-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-neutral-50">
                  <tr className="border-b border-neutral-200 text-xs font-semibold text-neutral-600">
                    <th className="w-12 px-4 py-2.5">#</th>
                    <th className="w-24 px-3 py-2.5">Code</th>
                    <th className="px-3 py-2.5">Value</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="w-20 px-4 py-2.5 text-right" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {annotated.map(({ item, error }) => (
                    <tr key={item.id} className="hover:bg-neutral-50">
                      <td className="px-4 py-2.5 font-mono text-xs text-neutral-500 tabular-nums">
                        {String(item.index + 1).padStart(3, '0')}
                      </td>
                      <td className="px-3 py-2">
                        {error ? (
                          <span className="text-xs text-neutral-400">—</span>
                        ) : (
                          <MiniSymbolThumb value={item.value} code={code} />
                        )}
                      </td>
                      <td className="max-w-[240px] px-3 py-2.5">
                        <p className="truncate font-mono text-xs font-medium text-neutral-950" title={item.value}>
                          {item.value}
                        </p>
                        {item.label && item.label !== item.value && (
                          <p className="truncate text-[11px] text-neutral-500" title={item.label}>
                            {item.label}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        {error ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-950">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{error}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-neutral-600">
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
                            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 disabled:opacity-35"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.index)}
                            aria-label={`Remove ${item.value}`}
                            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {showNextButton && (
        <div className="no-print pointer-events-none sticky bottom-[50px] z-20 mt-6 flex w-full justify-center">
          <button
            type="button"
            onClick={onNext}
            data-testid="data-next-btn"
            className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-lg bg-neutral-950 px-6 text-base font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.24)] transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
          >
            <span>Next</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </main>
  );
}
