export type InputMode = 'text' | 'csv';

export type SymbologyCategory = 'datamatrix' | 'qrcode' | 'barcode';

export type BarcodeSubtype = 'code128' | 'code39' | 'ean13' | 'upca' | 'itf14';

export type OutputMode = 'sheet' | 'combined' | 'single';

export type PaperFormatId = 'a4' | 'a5' | 'a6' | 'letter' | 'legal' | 'thermal_4x6' | 'custom';

export type PaperOrientation = 'portrait' | 'landscape';

export type SizeUnit = 'mm' | 'px';

export type ExportImageFormat = 'png' | 'jpg' | 'svg';

export type BackgroundStyle = 'white' | 'transparent';

export type AppView = 'data' | 'settings' | 'preview';

export interface BatchItem {
  id: string;
  index: number;
  value: string;
  label?: string;
}

export interface ParsedCsvData {
  fileName: string;
  headers: string[];
  rows: string[][];
}

export interface PaperSpec {
  id: PaperFormatId;
  name: string;
  shortLabel: string;
  widthMm: number;
  heightMm: number;
}

export interface CodeSettings {
  category: SymbologyCategory;
  barcodeSubtype: BarcodeSubtype;
  unit: SizeUnit;
  dpi: 150 | 300;
  /** Physical width in mm (used directly when unit==='mm', or derived when unit==='px') */
  widthMm: number;
  /** Physical height in mm (for 1D barcodes; 2D codes remain square using widthMm) */
  heightMm: number;
  /** Pixel width when unit==='px' */
  widthPx: number;
  /** Pixel height when unit==='px' (1D barcodes; 2D codes remain square using widthPx) */
  heightPx: number;
  /** Quiet zone padding around code in mm (or scaled proportionally for px) */
  quietZoneMm: number;
  showLabel: boolean;
  labelFontSizePt: number;
  ecLevel: 'L' | 'M' | 'Q' | 'H';
}

export interface SheetSettings {
  paperId: PaperFormatId;
  orientation: PaperOrientation;
  customWidthMm?: number;
  customHeightMm?: number;
  marginMm: number;
  gapXMm: number;
  gapYMm: number;
  showCutGuides: boolean;
  centerGrid: boolean;
}

export interface CombinedSettings {
  columns: number; // 0 = auto
  gapPx: number;
  paddingPx: number;
  background: BackgroundStyle;
  format: ExportImageFormat;
}

export interface SingleSettings {
  format: ExportImageFormat;
  background: BackgroundStyle;
}

export interface PresetConfig {
  id: string;
  title: string;
  summary: string;
  specs: string;
  outputMode: OutputMode;
  code: Partial<CodeSettings>;
  sheet?: Partial<SheetSettings>;
  combined?: Partial<CombinedSettings>;
  single?: Partial<SingleSettings>;
  sampleText?: string;
}

export interface SheetCell {
  item: BatchItem;
  col: number;
  row: number;
  xMm: number;
  yMm: number;
  cellWidthMm: number;
  cellHeightMm: number;
  codeWidthMm: number;
  codeHeightMm: number;
  labelHeightMm: number;
}

export interface SheetLayoutPlan {
  paperWidthMm: number;
  paperHeightMm: number;
  printableWidthMm: number;
  printableHeightMm: number;
  cellWidthMm: number;
  cellHeightMm: number;
  codeWidthMm: number;
  codeHeightMm: number;
  labelHeightMm: number;
  columns: number;
  rows: number;
  perPage: number;
  totalPages: number;
  pages: SheetCell[][];
  fitsOnPaper: boolean;
}

export interface CombinedCell {
  item: BatchItem;
  col: number;
  row: number;
  xPx: number;
  yPx: number;
  cellWidthPx: number;
  cellHeightPx: number;
  codeWidthPx: number;
  codeHeightPx: number;
  labelHeightPx: number;
}

export interface CombinedLayoutPlan {
  widthPx: number;
  heightPx: number;
  columns: number;
  rows: number;
  cellWidthPx: number;
  cellHeightPx: number;
  codeWidthPx: number;
  codeHeightPx: number;
  labelHeightPx: number;
  cells: CombinedCell[];
}
