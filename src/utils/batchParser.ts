import type { BatchItem, ParsedCsvData } from '../types/batch';

export interface ParseTextOptions {
  trimLines?: boolean;
  deduplicate?: boolean;
}

/**
 * Parses pasted text where every non-empty newline represents a distinct code.
 */
export function parseMultilineText(
  rawText: string,
  options: ParseTextOptions = {}
): BatchItem[] {
  const { trimLines = true, deduplicate = false } = options;
  if (!rawText) return [];

  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const seen = new Set<string>();
  const items: BatchItem[] = [];

  for (const rawLine of rawLines) {
    const value = trimLines ? rawLine.trim() : rawLine;
    if (!value || value.trim().length === 0) continue;
    if (deduplicate && seen.has(value)) continue;
    seen.add(value);
    const idx = items.length;
    items.push({
      id: `txt-${idx}-${value.slice(0, 24)}`,
      index: idx,
      value,
    });
  }

  return items;
}

/**
 * Detects whether a CSV/TSV text uses comma, semicolon, or tab as its delimiter.
 */
export function detectDelimiter(text: string): ',' | ';' | '\t' {
  const firstLine = text.replace(/\r\n/g, '\n').split('\n').find((line) => line.trim().length > 0) ?? '';
  let commas = 0;
  let semicolons = 0;
  let tabs = 0;
  let inQuotes = false;

  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semicolons++;
      else if (ch === '\t') tabs++;
    }
  }

  if (tabs >= commas && tabs >= semicolons && tabs > 0) return '\t';
  if (semicolons > commas && semicolons > 0) return ';';
  return ',';
}

/**
 * RFC-4180 compliant CSV parser supporting quoted fields, escaped quotes (""),
 * embedded delimiters, and multiline quoted values.
 */
export function parseCsvString(rawContent: string, fileName = 'upload.csv'): ParsedCsvData {
  const content = rawContent.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM
  const delimiter = detectDelimiter(content);

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  // Push trailing field/row
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length === 0) {
    return { fileName, headers: [], rows: [] };
  }

  const maxCols = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const normalizedRows = rows.map((row) => {
    if (row.length === maxCols) return row;
    return [...row, ...Array(maxCols - row.length).fill('')];
  });

  const headers = normalizedRows[0].map((val, idx) => val || `Column ${idx + 1}`);
  return {
    fileName,
    headers,
    rows: normalizedRows,
  };
}

export interface ExtractCsvOptions {
  hasHeader: boolean;
  valueColumnIndex: number;
  labelColumnIndex: number | null;
  deduplicate?: boolean;
}

/**
 * Extracts BatchItems from parsed CSV rows using the chosen value and optional label column.
 */
export function extractItemsFromCsv(
  csv: ParsedCsvData,
  options: ExtractCsvOptions
): BatchItem[] {
  const { hasHeader, valueColumnIndex, labelColumnIndex, deduplicate = false } = options;
  if (!csv.rows.length) return [];

  const startRow = hasHeader && csv.rows.length > 1 ? 1 : 0;
  const seen = new Set<string>();
  const items: BatchItem[] = [];

  for (let r = startRow; r < csv.rows.length; r++) {
    const row = csv.rows[r];
    const value = (row[valueColumnIndex] ?? '').trim();
    if (!value) continue;
    if (deduplicate && seen.has(value)) continue;
    seen.add(value);

    const rawLabel =
      labelColumnIndex !== null && labelColumnIndex >= 0
        ? (row[labelColumnIndex] ?? '').trim()
        : undefined;

    const idx = items.length;
    items.push({
      id: `csv-${idx}-${value.slice(0, 24)}`,
      index: idx,
      value,
      label: rawLabel || undefined,
    });
  }

  return items;
}

/**
 * Produces a filesystem-safe filename for single-image exports.
 */
export function sanitizeFileName(value: string, index: number, ext: 'png' | 'jpg' | 'svg'): string {
  const padded = String(index + 1).padStart(3, '0');
  const cleaned = value
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const stem = cleaned || `code`;
  return `${padded}_${stem}.${ext}`;
}

export const SAMPLE_BATCHES = {
  serials: {
    name: 'Hardware Serials (12)',
    text: [
      'DM-2026-00418-A',
      'DM-2026-00419-A',
      'DM-2026-00420-B',
      'DM-2026-00421-B',
      'DM-2026-00422-C',
      'DM-2026-00423-C',
      'DM-2026-00424-D',
      'DM-2026-00425-D',
      'DM-2026-00426-E',
      'DM-2026-00427-E',
      'DM-2026-00428-F',
      'DM-2026-00429-F',
    ].join('\n'),
  },
  ean13: {
    name: 'Retail EAN-13 (8)',
    text: [
      '4006381333931',
      '5901234123457',
      '9780141036144',
      '8806091234561',
      '4902505123450',
      '3017620422003',
      '5000159461122',
      '7613034626844',
    ].join('\n'),
  },
  urls: {
    name: 'Asset QR Links (6)',
    text: [
      'https://assets.example.org/bay-01/pump-a',
      'https://assets.example.org/bay-01/pump-b',
      'https://assets.example.org/bay-02/valve-14',
      'https://assets.example.org/bay-02/sensor-09',
      'https://assets.example.org/bay-03/motor-22',
      'https://assets.example.org/bay-03/panel-04',
    ].join('\n'),
  },
} as const;

export const SAMPLE_CSV_CONTENT = [
  'sku,product_name,warehouse_bin',
  'GP-88410-X1,Torque Sensor Module,A-04',
  'GP-88411-X1,Optical Encoder 12V,A-05',
  'GP-88412-X2,Stepper Driver Board,B-01',
  'GP-88413-X2,Aluminum Heatsink 40mm,B-02',
  'GP-88414-X3,DIN Rail Power 24V,C-11',
  'GP-88415-X3,Thermal Probe PT100,C-12',
].join('\n');
