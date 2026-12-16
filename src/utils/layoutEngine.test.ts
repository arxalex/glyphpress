import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCombinedLayout,
  computeSheetLayout,
  mmToPx,
  pxToMm,
  validateValueForSymbology,
} from './layoutEngine';
import type { BatchItem, CodeSettings, CombinedSettings, SheetSettings } from '../types/batch';

const sampleItems = (count: number): BatchItem[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `item-${i}`,
    index: i,
    value: `CODE-${String(i + 1).padStart(3, '0')}`,
  }));

const baseCode: CodeSettings = {
  category: 'datamatrix',
  barcodeSubtype: 'code128',
  unit: 'mm',
  dpi: 300,
  widthMm: 30,
  heightMm: 18,
  widthPx: 300,
  heightPx: 140,
  quietZoneMm: 2,
  showLabel: true,
  labelFontSizePt: 8,
  ecLevel: 'M',
};

const baseSheet: SheetSettings = {
  paperId: 'a4',
  orientation: 'portrait',
  marginMm: 12,
  gapXMm: 6,
  gapYMm: 6,
  showCutGuides: true,
  centerGrid: true,
};

test('mmToPx and pxToMm round-trip accurately at 300 DPI', () => {
  assert.equal(mmToPx(25.4, 300), 300);
  assert.equal(pxToMm(300, 300), 25.4);
});

test('computeSheetLayout paginates A4 and A5 sheets accurately', () => {
  const items = sampleItems(40);
  const a4Plan = computeSheetLayout(items, baseCode, baseSheet);
  assert.equal(a4Plan.paperWidthMm, 210);
  assert.equal(a4Plan.paperHeightMm, 297);
  assert.equal(a4Plan.fitsOnPaper, true);
  assert.ok(a4Plan.columns >= 4);
  assert.ok(a4Plan.rows >= 5);
  assert.equal(a4Plan.totalPages, Math.ceil(40 / a4Plan.perPage));

  const a5Plan = computeSheetLayout(items, baseCode, { ...baseSheet, paperId: 'a5' });
  assert.equal(a5Plan.paperWidthMm, 148);
  assert.equal(a5Plan.paperHeightMm, 210);
  assert.ok(a5Plan.perPage < a4Plan.perPage, 'A5 should hold fewer codes per page than A4');
  assert.ok(a5Plan.totalPages > a4Plan.totalPages, 'A5 should require more pages than A4');
});

test('computeSheetLayout respects landscape orientation', () => {
  const landscape = computeSheetLayout(sampleItems(5), baseCode, {
    ...baseSheet,
    paperId: 'a5',
    orientation: 'landscape',
  });
  assert.equal(landscape.paperWidthMm, 210);
  assert.equal(landscape.paperHeightMm, 148);
});

test('computeSheetLayout supports custom paper dimensions and clamping', () => {
  const customWide = computeSheetLayout(sampleItems(12), baseCode, {
    ...baseSheet,
    paperId: 'custom',
    orientation: 'landscape',
    customWidthMm: 160,
    customHeightMm: 90,
    marginMm: 6,
  });
  assert.equal(customWide.paperWidthMm, 160);
  assert.equal(customWide.paperHeightMm, 90);
  assert.equal(customWide.fitsOnPaper, true);
  assert.ok(customWide.columns >= 3);
  assert.equal(customWide.totalPages, Math.ceil(12 / customWide.perPage));

  const clamped = computeSheetLayout(sampleItems(1), baseCode, {
    ...baseSheet,
    paperId: 'custom',
    customWidthMm: 5,
    customHeightMm: 2000,
  });
  assert.equal(clamped.paperWidthMm, 20);
  assert.equal(clamped.paperHeightMm, 1000);
});

test('computeCombinedLayout computes grid dimensions for single composite image', () => {
  const combined: CombinedSettings = {
    columns: 4,
    gapPx: 16,
    paddingPx: 24,
    background: 'white',
    format: 'png',
  };
  const plan = computeCombinedLayout(sampleItems(10), { ...baseCode, unit: 'px', widthPx: 200, quietZoneMm: 0, showLabel: false }, combined);
  assert.equal(plan.columns, 4);
  assert.equal(plan.rows, 3);
  assert.equal(plan.cells.length, 10);
  // width = 24*2 + 4*200 + 3*16 = 48 + 800 + 48 = 896
  assert.equal(plan.widthPx, 896);
  assert.equal(plan.heightPx, 24 * 2 + 3 * 200 + 2 * 16);
});

test('validateValueForSymbology enforces format rules cleanly', () => {
  assert.equal(validateValueForSymbology('4006381333931', 'barcode', 'ean13'), null);
  assert.notEqual(validateValueForSymbology('ABC-123', 'barcode', 'ean13'), null);
  assert.equal(validateValueForSymbology('Hello-123', 'barcode', 'code128'), null);
  assert.notEqual(validateValueForSymbology('lowercase', 'barcode', 'code39'), null);
  assert.equal(validateValueForSymbology('UPPER-123', 'barcode', 'code39'), null);
  assert.equal(validateValueForSymbology('https://example.com', 'qrcode', 'code128'), null);
  assert.equal(validateValueForSymbology('DM-9988', 'datamatrix', 'code128'), null);
});
