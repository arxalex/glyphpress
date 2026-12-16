import type {
  BarcodeSubtype,
  BatchItem,
  CodeSettings,
  CombinedCell,
  CombinedLayoutPlan,
  CombinedSettings,
  PaperFormatId,
  PaperOrientation,
  PaperSpec,
  SheetCell,
  SheetLayoutPlan,
  SheetSettings,
  SymbologyCategory,
} from '../types/batch';

export const PAPER_SPECS: Record<PaperFormatId, PaperSpec> = {
  a4: { id: 'a4', name: 'A4 (210 × 297 mm)', shortLabel: 'A4', widthMm: 210, heightMm: 297 },
  a5: { id: 'a5', name: 'A5 (148 × 210 mm)', shortLabel: 'A5', widthMm: 148, heightMm: 210 },
  a6: { id: 'a6', name: 'A6 (105 × 148 mm)', shortLabel: 'A6', widthMm: 105, heightMm: 148 },
  letter: {
    id: 'letter',
    name: 'US Letter (215.9 × 279.4 mm)',
    shortLabel: 'US Letter',
    widthMm: 215.9,
    heightMm: 279.4,
  },
  legal: {
    id: 'legal',
    name: 'US Legal (215.9 × 355.6 mm)',
    shortLabel: 'US Legal',
    widthMm: 215.9,
    heightMm: 355.6,
  },
  thermal_4x6: {
    id: 'thermal_4x6',
    name: '4×6" Label (101.6 × 152.4 mm)',
    shortLabel: '4×6"',
    widthMm: 101.6,
    heightMm: 152.4,
  },
  custom: {
    id: 'custom',
    name: 'Custom',
    shortLabel: 'Custom',
    widthMm: 100,
    heightMm: 150,
  },
};

export const MM_PER_INCH = 25.4;

export function mmToPx(mm: number, dpi: number): number {
  if (mm <= 0) return 0;
  return Math.max(1, Math.round((mm / MM_PER_INCH) * dpi));
}

export function pxToMm(px: number, dpi: number): number {
  return Number(((px / dpi) * MM_PER_INCH).toFixed(2));
}

export function isSquareSymbology(category: SymbologyCategory): boolean {
  return category === 'datamatrix' || category === 'qrcode';
}

export function getOrientedPaperSize(
  paperId: PaperFormatId,
  orientation: PaperOrientation,
  customWidthMm?: number,
  customHeightMm?: number
): { widthMm: number; heightMm: number } {
  const spec = PAPER_SPECS[paperId];
  if (paperId === 'custom') {
    const widthMm = Math.min(1000, Math.max(20, Number(customWidthMm) || spec.widthMm));
    const heightMm = Math.min(1000, Math.max(20, Number(customHeightMm) || spec.heightMm));
    return { widthMm, heightMm };
  }
  if (orientation === 'landscape') {
    return { widthMm: spec.heightMm, heightMm: spec.widthMm };
  }
  return { widthMm: spec.widthMm, heightMm: spec.heightMm };
}

/**
 * Resolves the effective physical code dimensions in millimeters regardless of whether
 * the user is currently editing in mm or px mode.
 */
export function resolveCodeDimensionsMm(code: CodeSettings): {
  codeWidthMm: number;
  codeHeightMm: number;
  quietZoneMm: number;
  labelHeightMm: number;
} {
  const square = isSquareSymbology(code.category);
  const codeWidthMm =
    code.unit === 'mm' ? Math.max(6, code.widthMm) : Math.max(6, pxToMm(code.widthPx, code.dpi));
  const codeHeightMm = square
    ? codeWidthMm
    : code.unit === 'mm'
      ? Math.max(6, code.heightMm)
      : Math.max(6, pxToMm(code.heightPx, code.dpi));

  const quietZoneMm = Math.max(0, code.quietZoneMm);
  // 1 pt = 0.352778 mm; add breathing room above and below caption
  const labelHeightMm = code.showLabel ? Number((code.labelFontSizePt * 0.352778 * 1.45 + 1.8).toFixed(2)) : 0;

  return { codeWidthMm, codeHeightMm, quietZoneMm, labelHeightMm };
}

/**
 * Resolves the effective pixel code dimensions for raster/digital exports.
 */
export function resolveCodeDimensionsPx(code: CodeSettings): {
  codeWidthPx: number;
  codeHeightPx: number;
  quietZonePx: number;
  labelHeightPx: number;
  fontSizePx: number;
} {
  const square = isSquareSymbology(code.category);
  const codeWidthPx =
    code.unit === 'px' ? Math.max(40, Math.round(code.widthPx)) : mmToPx(Math.max(6, code.widthMm), code.dpi);
  const codeHeightPx = square
    ? codeWidthPx
    : code.unit === 'px'
      ? Math.max(32, Math.round(code.heightPx))
      : mmToPx(Math.max(6, code.heightMm), code.dpi);

  const quietZonePx = Math.max(0, mmToPx(code.quietZoneMm, code.dpi));
  const fontSizePx = Math.max(10, Math.round((code.labelFontSizePt / 72) * code.dpi));
  const labelHeightPx = code.showLabel ? Math.round(fontSizePx * 1.5 + Math.max(6, fontSizePx * 0.35)) : 0;

  return { codeWidthPx, codeHeightPx, quietZonePx, labelHeightPx, fontSizePx };
}

/**
 * Computes exact millimeter coordinates and multi-page pagination for sheet layouts
 * (A4, A5, A6, US Letter, US Legal, Thermal 4x6").
 */
export function computeSheetLayout(
  items: BatchItem[],
  code: CodeSettings,
  sheet: SheetSettings
): SheetLayoutPlan {
  const { widthMm: paperWidthMm, heightMm: paperHeightMm } = getOrientedPaperSize(
    sheet.paperId,
    sheet.orientation,
    sheet.customWidthMm,
    sheet.customHeightMm
  );

  const marginMm = Math.max(0, sheet.marginMm);
  const gapXMm = Math.max(0, sheet.gapXMm);
  const gapYMm = Math.max(0, sheet.gapYMm);

  const printableWidthMm = Math.max(1, paperWidthMm - marginMm * 2);
  const printableHeightMm = Math.max(1, paperHeightMm - marginMm * 2);

  const { codeWidthMm, codeHeightMm, quietZoneMm, labelHeightMm } = resolveCodeDimensionsMm(code);
  const cellWidthMm = codeWidthMm + quietZoneMm * 2;
  const cellHeightMm = codeHeightMm + quietZoneMm * 2 + labelHeightMm;

  const fitsOnPaper = cellWidthMm <= printableWidthMm + 0.01 && cellHeightMm <= printableHeightMm + 0.01;

  const columns = fitsOnPaper
    ? Math.max(1, Math.floor((printableWidthMm + gapXMm) / (cellWidthMm + gapXMm)))
    : 1;
  const rows = fitsOnPaper
    ? Math.max(1, Math.floor((printableHeightMm + gapYMm) / (cellHeightMm + gapYMm)))
    : 1;

  const perPage = Math.max(1, columns * rows);
  const totalPages = items.length === 0 ? 1 : Math.ceil(items.length / perPage);

  const gridWidthMm = columns * cellWidthMm + (columns - 1) * gapXMm;
  const offsetXMm = sheet.centerGrid
    ? Math.max(marginMm, (paperWidthMm - gridWidthMm) / 2)
    : marginMm;
  const offsetYMm = marginMm;

  const pages: SheetCell[][] = [];
  for (let p = 0; p < totalPages; p++) {
    const slice = items.slice(p * perPage, (p + 1) * perPage);
    const pageCells: SheetCell[] = slice.map((item, idx) => {
      const col = idx % columns;
      const row = Math.floor(idx / columns);
      const xMm = Number((offsetXMm + col * (cellWidthMm + gapXMm)).toFixed(3));
      const yMm = Number((offsetYMm + row * (cellHeightMm + gapYMm)).toFixed(3));
      return {
        item,
        col,
        row,
        xMm,
        yMm,
        cellWidthMm,
        cellHeightMm,
        codeWidthMm,
        codeHeightMm,
        labelHeightMm,
      };
    });
    pages.push(pageCells);
  }

  return {
    paperWidthMm,
    paperHeightMm,
    printableWidthMm,
    printableHeightMm,
    cellWidthMm,
    cellHeightMm,
    codeWidthMm,
    codeHeightMm,
    labelHeightMm,
    columns,
    rows,
    perPage,
    totalPages,
    pages,
    fitsOnPaper,
  };
}

/**
 * Computes exact pixel coordinates for a single combined image containing every code in the batch.
 */
export function computeCombinedLayout(
  items: BatchItem[],
  code: CodeSettings,
  combined: CombinedSettings
): CombinedLayoutPlan {
  const { codeWidthPx, codeHeightPx, quietZonePx, labelHeightPx } = resolveCodeDimensionsPx(code);
  const cellWidthPx = codeWidthPx + quietZonePx * 2;
  const cellHeightPx = codeHeightPx + quietZonePx * 2 + labelHeightPx;

  const count = items.length;
  const paddingPx = Math.max(0, Math.round(combined.paddingPx));
  const gapPx = Math.max(0, Math.round(combined.gapPx));

  if (count === 0) {
    return {
      widthPx: cellWidthPx + paddingPx * 2,
      heightPx: cellHeightPx + paddingPx * 2,
      columns: 1,
      rows: 1,
      cellWidthPx,
      cellHeightPx,
      codeWidthPx,
      codeHeightPx,
      labelHeightPx,
      cells: [],
    };
  }

  let columns: number;
  if (combined.columns > 0) {
    columns = Math.min(count, Math.max(1, combined.columns));
  } else {
    // Auto-grid: pick a pleasing aspect-balanced column count
    const aspectRatio = cellHeightPx / Math.max(1, cellWidthPx);
    const ideal = Math.ceil(Math.sqrt(count * aspectRatio));
    columns = Math.min(count, Math.max(1, Math.min(8, ideal)));
  }

  const rows = Math.ceil(count / columns);
  const widthPx = paddingPx * 2 + columns * cellWidthPx + (columns - 1) * gapPx;
  const heightPx = paddingPx * 2 + rows * cellHeightPx + (rows - 1) * gapPx;

  const cells: CombinedCell[] = items.map((item, idx) => {
    const col = idx % columns;
    const row = Math.floor(idx / columns);
    return {
      item,
      col,
      row,
      xPx: paddingPx + col * (cellWidthPx + gapPx),
      yPx: paddingPx + row * (cellHeightPx + gapPx),
      cellWidthPx,
      cellHeightPx,
      codeWidthPx,
      codeHeightPx,
      labelHeightPx,
    };
  });

  return {
    widthPx,
    heightPx,
    columns,
    rows,
    cellWidthPx,
    cellHeightPx,
    codeWidthPx,
    codeHeightPx,
    labelHeightPx,
    cells,
  };
}

/**
 * Resolves the bwip-js `bcid` identifier for the current code settings.
 */
export function resolveBcid(category: SymbologyCategory, subtype: BarcodeSubtype): string {
  if (category === 'datamatrix') return 'datamatrix';
  if (category === 'qrcode') return 'qrcode';
  return subtype;
}

/**
 * Validates whether a given text value can be encoded by the selected symbology.
 * Returns null when valid, or a clear human-readable reason when invalid.
 */
export function validateValueForSymbology(
  value: string,
  category: SymbologyCategory,
  subtype: BarcodeSubtype
): string | null {
  if (!value || value.trim().length === 0) {
    return 'Value is empty.';
  }

  if (category === 'datamatrix') {
    if (value.length > 2335) return 'Exceeds Data Matrix maximum length (2335 chars).';
    return null;
  }

  if (category === 'qrcode') {
    if (value.length > 2953) return 'Exceeds QR Code capacity (2953 bytes).';
    return null;
  }

  switch (subtype) {
    case 'code128': {
      // Standard ASCII 0-127
      if (/[^\x20-\x7E]/.test(value)) {
        return 'Code 128 supports printable ASCII characters only.';
      }
      return null;
    }
    case 'code39': {
      if (!/^[0-9A-Z\-. $/+%]+$/.test(value)) {
        return 'Code 39 allows uppercase A-Z, digits 0-9, space, and - . $ / + %';
      }
      return null;
    }
    case 'ean13': {
      if (!/^\d{12,13}$/.test(value)) {
        return 'EAN-13 requires 12 digits (auto check digit) or 13 digits.';
      }
      return null;
    }
    case 'upca': {
      if (!/^\d{11,12}$/.test(value)) {
        return 'UPC-A requires 11 digits (auto check digit) or 12 digits.';
      }
      return null;
    }
    case 'itf14': {
      if (!/^\d{13,14}$/.test(value)) {
        return 'ITF-14 requires 13 or 14 numeric digits.';
      }
      return null;
    }
    default:
      return null;
  }
}
