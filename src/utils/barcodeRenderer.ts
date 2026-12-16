import bwipjs from 'bwip-js/browser';
import type {
  BackgroundStyle,
  BatchItem,
  CodeSettings,
  CombinedLayoutPlan,
  CombinedSettings,
  SheetCell,
  SheetLayoutPlan,
  SheetSettings,
} from '../types/batch';
import {
  isSquareSymbology,
  mmToPx,
  resolveBcid,
  resolveCodeDimensionsPx,
  validateValueForSymbology,
} from './layoutEngine';

export interface RenderedSymbol {
  canvas: HTMLCanvasElement | null;
  error: string | null;
}

// Small bounded cache of raw symbol canvases to keep slider interactions instant
const rawCanvasCache = new Map<string, RenderedSymbol>();
const MAX_CACHE_ENTRIES = 600;

function setCache(key: string, value: RenderedSymbol) {
  if (rawCanvasCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = rawCanvasCache.keys().next().value;
    if (firstKey !== undefined) {
      rawCanvasCache.delete(firstKey);
    }
  }
  rawCanvasCache.set(key, value);
}

type ExtendedRenderOptions = bwipjs.RenderOptions & {
  eclevel?: 'L' | 'M' | 'Q' | 'H';
};

function buildBwipOptions(value: string, code: CodeSettings): ExtendedRenderOptions {
  const bcid = resolveBcid(code.category, code.barcodeSubtype);
  const opts: ExtendedRenderOptions = {
    bcid,
    text: value,
    scale: code.category === 'barcode' ? 4 : 6,
    includetext: false, // We draw our own crisp, font-consistent caption below
    paddingwidth: 0,
    paddingheight: 0,
  };

  if (code.category === 'qrcode') {
    opts.eclevel = code.ecLevel;
  }

  if (code.category === 'barcode') {
    // Keep barcode bars tall enough for crisp scaling into target aspect ratio
    opts.height = 18;
  }

  return opts;
}

/**
 * Renders the raw barcode/QR/Data Matrix symbol (without quiet zone or caption) to an HTMLCanvasElement.
 */
export function renderRawSymbolCanvas(value: string, code: CodeSettings): RenderedSymbol {
  const bcid = resolveBcid(code.category, code.barcodeSubtype);
  const cacheKey = `${bcid}|${code.category === 'qrcode' ? code.ecLevel : ''}|${value}`;
  const cached = rawCanvasCache.get(cacheKey);
  if (cached) return cached;

  const preValidation = validateValueForSymbology(value, code.category, code.barcodeSubtype);
  if (preValidation) {
    const res = { canvas: null, error: preValidation };
    setCache(cacheKey, res);
    return res;
  }

  try {
    const canvas = document.createElement('canvas');
    bwipjs.toCanvas(canvas, buildBwipOptions(value, code));
    const res = { canvas, error: null };
    setCache(cacheKey, res);
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to encode value';
    const cleaned = msg.replace(/^bwipp\.[^:]+:\s*/i, '');
    const res = { canvas: null, error: cleaned };
    setCache(cacheKey, res);
    return res;
  }
}

/**
 * Draws a crisp scaled symbol onto a target 2D canvas context with nearest-neighbor scaling
 * so bars and matrix modules never blur.
 */
function drawSymbolCrisp(
  ctx: CanvasRenderingContext2D,
  symbolCanvas: HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  preserveAspect: boolean
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (preserveAspect) {
    const scale = Math.min(dw / symbolCanvas.width, dh / symbolCanvas.height);
    const drawW = symbolCanvas.width * scale;
    const drawH = symbolCanvas.height * scale;
    const offsetX = dx + (dw - drawW) / 2;
    const offsetY = dy + (dh - drawH) / 2;
    ctx.drawImage(symbolCanvas, offsetX, offsetY, drawW, drawH);
  } else {
    ctx.drawImage(symbolCanvas, dx, dy, dw, dh);
  }

  ctx.restore();
}

/**
 * Draws a centered, truncated monospace label beneath a code.
 */
function drawLabelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  baselineY: number,
  maxWidth: number,
  fontSizePx: number
) {
  ctx.save();
  ctx.fillStyle = '#0F172A';
  ctx.font = `500 ${fontSizePx}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let display = text;
  if (ctx.measureText(display).width > maxWidth && maxWidth > 16) {
    while (display.length > 3 && ctx.measureText(display + '…').width > maxWidth) {
      display = display.slice(0, -1);
    }
    display += '…';
  }
  ctx.fillText(display, centerX, baselineY);
  ctx.restore();
}

function drawErrorPlaceholder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fontSizePx: number
) {
  ctx.save();
  ctx.fillStyle = '#FEF2F2';
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = Math.max(1, Math.round(fontSizePx * 0.1));
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = '#B91C1C';
  ctx.font = `600 ${Math.max(9, Math.round(fontSizePx * 0.85))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Invalid format', x + w / 2, y + h / 2);
  ctx.restore();
}

/**
 * Renders one standalone code image (for Single Image per Code mode & download).
 */
export function renderSingleCodeCanvas(
  item: BatchItem,
  code: CodeSettings,
  background: BackgroundStyle
): { canvas: HTMLCanvasElement; error: string | null } {
  const { codeWidthPx, codeHeightPx, quietZonePx, labelHeightPx, fontSizePx } =
    resolveCodeDimensionsPx(code);
  const totalW = codeWidthPx + quietZonePx * 2;
  const totalH = codeHeightPx + quietZonePx * 2 + labelHeightPx;

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;

  if (background === 'white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, totalW, totalH);
  }

  const symbol = renderRawSymbolCanvas(item.value, code);
  if (symbol.canvas) {
    drawSymbolCrisp(
      ctx,
      symbol.canvas,
      quietZonePx,
      quietZonePx,
      codeWidthPx,
      codeHeightPx,
      isSquareSymbology(code.category)
    );
  } else {
    drawErrorPlaceholder(ctx, quietZonePx, quietZonePx, codeWidthPx, codeHeightPx, fontSizePx);
  }

  if (code.showLabel && labelHeightPx > 0) {
    const caption = item.label || item.value;
    drawLabelText(
      ctx,
      caption,
      totalW / 2,
      quietZonePx + codeHeightPx + quietZonePx * 0.35 + labelHeightPx / 2,
      totalW - Math.max(8, quietZonePx),
      fontSizePx
    );
  }

  return { canvas, error: symbol.error };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Extracts the inner markup and viewBox of a bwip-js SVG string so we can cleanly
 * compose exact-dimension standalone or grid SVGs.
 */
function generateInnerBwipSvg(
  value: string,
  code: CodeSettings
): { inner: string; viewBox: [number, number, number, number] } | null {
  const preValidation = validateValueForSymbology(value, code.category, code.barcodeSubtype);
  if (preValidation) return null;

  try {
    const rawSvg = bwipjs.toSVG(buildBwipOptions(value, code));
    const vbMatch = rawSvg.match(/viewBox="([^"]+)"/);
    const parts = vbMatch ? vbMatch[1].trim().split(/\s+/).map(Number) : [0, 0, 100, 100];
    const openEnd = rawSvg.indexOf('>');
    const closeStart = rawSvg.lastIndexOf('</svg>');
    if (openEnd === -1 || closeStart === -1) return null;
    const inner = rawSvg.slice(openEnd + 1, closeStart);
    return {
      inner,
      viewBox: [parts[0] || 0, parts[1] || 0, parts[2] || 100, parts[3] || 100],
    };
  } catch {
    return null;
  }
}

/**
 * Generates a crisp standalone SVG document for a single batch item.
 */
export function renderSingleCodeSvg(
  item: BatchItem,
  code: CodeSettings,
  background: BackgroundStyle
): string | null {
  const innerSvg = generateInnerBwipSvg(item.value, code);
  if (!innerSvg) return null;

  const { codeWidthPx, codeHeightPx, quietZonePx, labelHeightPx, fontSizePx } =
    resolveCodeDimensionsPx(code);
  const totalW = codeWidthPx + quietZonePx * 2;
  const totalH = codeHeightPx + quietZonePx * 2 + labelHeightPx;
  const preserveAspect = isSquareSymbology(code.category) ? 'xMidYMid meet' : 'none';
  const caption = item.label || item.value;

  const bgRect =
    background === 'white'
      ? `<rect width="${totalW}" height="${totalH}" fill="#FFFFFF"/>`
      : '';

  const labelEl =
    code.showLabel && labelHeightPx > 0
      ? `<text x="${totalW / 2}" y="${quietZonePx + codeHeightPx + quietZonePx * 0.35 + labelHeightPx / 2}" text-anchor="middle" dominant-baseline="central" font-family="IBM Plex Mono, monospace" font-size="${fontSizePx}" font-weight="500" fill="#0F172A">${escapeXml(caption)}</text>`
      : '';

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">`,
    bgRect,
    `<svg x="${quietZonePx}" y="${quietZonePx}" width="${codeWidthPx}" height="${codeHeightPx}" viewBox="${innerSvg.viewBox.join(' ')}" preserveAspectRatio="${preserveAspect}">`,
    innerSvg.inner,
    `</svg>`,
    labelEl,
    `</svg>`,
  ].join('\n');
}

/**
 * Renders ALL codes onto one single combined composite canvas.
 */
export function renderCombinedCanvas(
  plan: CombinedLayoutPlan,
  code: CodeSettings,
  combined: CombinedSettings,
  maxPreviewScale = 1
): HTMLCanvasElement {
  const scale = Math.min(1, maxPreviewScale);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(plan.widthPx * scale));
  canvas.height = Math.max(1, Math.round(plan.heightPx * scale));
  const ctx = canvas.getContext('2d')!;

  ctx.save();
  ctx.scale(scale, scale);

  if (combined.background === 'white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, plan.widthPx, plan.heightPx);
  }

  const { quietZonePx, fontSizePx } = resolveCodeDimensionsPx(code);
  const preserveAspect = isSquareSymbology(code.category);

  for (const cell of plan.cells) {
    const symbol = renderRawSymbolCanvas(cell.item.value, code);
    const codeX = cell.xPx + quietZonePx;
    const codeY = cell.yPx + quietZonePx;

    if (symbol.canvas) {
      drawSymbolCrisp(
        ctx,
        symbol.canvas,
        codeX,
        codeY,
        cell.codeWidthPx,
        cell.codeHeightPx,
        preserveAspect
      );
    } else {
      drawErrorPlaceholder(ctx, codeX, codeY, cell.codeWidthPx, cell.codeHeightPx, fontSizePx);
    }

    if (code.showLabel && cell.labelHeightPx > 0) {
      const caption = cell.item.label || cell.item.value;
      drawLabelText(
        ctx,
        caption,
        cell.xPx + cell.cellWidthPx / 2,
        codeY + cell.codeHeightPx + quietZonePx * 0.3 + cell.labelHeightPx / 2,
        cell.cellWidthPx - Math.max(6, quietZonePx * 0.5),
        fontSizePx
      );
    }
  }

  ctx.restore();
  return canvas;
}

/**
 * Generates a single combined SVG containing all codes in the batch.
 */
export function renderCombinedSvg(
  plan: CombinedLayoutPlan,
  code: CodeSettings,
  combined: CombinedSettings
): string {
  const { quietZonePx, fontSizePx } = resolveCodeDimensionsPx(code);
  const preserveAspect = isSquareSymbology(code.category) ? 'xMidYMid meet' : 'none';

  const bgRect =
    combined.background === 'white'
      ? `<rect width="${plan.widthPx}" height="${plan.heightPx}" fill="#FFFFFF"/>`
      : '';

  const cellChunks: string[] = [];

  for (const cell of plan.cells) {
    const innerSvg = generateInnerBwipSvg(cell.item.value, code);
    const codeX = cell.xPx + quietZonePx;
    const codeY = cell.yPx + quietZonePx;

    if (innerSvg) {
      cellChunks.push(
        `<svg x="${codeX}" y="${codeY}" width="${cell.codeWidthPx}" height="${cell.codeHeightPx}" viewBox="${innerSvg.viewBox.join(' ')}" preserveAspectRatio="${preserveAspect}">${innerSvg.inner}</svg>`
      );
    } else {
      cellChunks.push(
        `<rect x="${codeX}" y="${codeY}" width="${cell.codeWidthPx}" height="${cell.codeHeightPx}" fill="#FEF2F2" stroke="#DC2626"/>`
      );
    }

    if (code.showLabel && cell.labelHeightPx > 0) {
      const caption = cell.item.label || cell.item.value;
      cellChunks.push(
        `<text x="${cell.xPx + cell.cellWidthPx / 2}" y="${codeY + cell.codeHeightPx + quietZonePx * 0.3 + cell.labelHeightPx / 2}" text-anchor="middle" dominant-baseline="central" font-family="IBM Plex Mono, monospace" font-size="${fontSizePx}" font-weight="500" fill="#0F172A">${escapeXml(caption)}</text>`
      );
    }
  }

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${plan.widthPx}" height="${plan.heightPx}" viewBox="0 0 ${plan.widthPx} ${plan.heightPx}">`,
    bgRect,
    ...cellChunks,
    `</svg>`,
  ].join('\n');
}

/**
 * Renders one physical sheet page (A4, A5, A6, Letter, Legal, 4x6") to a crisp HTMLCanvasElement
 * at the specified DPI (e.g., 120 DPI for live preview or 300 DPI for PNG print export).
 */
export function renderSheetPageCanvas(
  plan: SheetLayoutPlan,
  pageIndex: number,
  code: CodeSettings,
  sheet: SheetSettings,
  dpi: number
): HTMLCanvasElement {
  const widthPx = mmToPx(plan.paperWidthMm, dpi);
  const heightPx = mmToPx(plan.paperHeightMm, dpi);

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d')!;

  // Paper white surface
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const cells: SheetCell[] = plan.pages[pageIndex] ?? [];
  const pxPerMm = dpi / 25.4;
  const fontSizePx = Math.max(8, Math.round((code.labelFontSizePt / 72) * dpi));
  const preserveAspect = isSquareSymbology(code.category);

  for (const cell of cells) {
    const x = cell.xMm * pxPerMm;
    const y = cell.yMm * pxPerMm;
    const cw = cell.cellWidthMm * pxPerMm;
    const ch = cell.cellHeightMm * pxPerMm;
    const qz = code.quietZoneMm * pxPerMm;
    const codeW = cell.codeWidthMm * pxPerMm;
    const codeH = cell.codeHeightMm * pxPerMm;
    const labelH = cell.labelHeightMm * pxPerMm;

    if (sheet.showCutGuides) {
      ctx.save();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = Math.max(1, pxPerMm * 0.22);
      ctx.setLineDash([Math.max(2, pxPerMm * 1.4), Math.max(2, pxPerMm * 1.4)]);
      ctx.strokeRect(x, y, cw, ch);
      ctx.restore();
    }

    const symbol = renderRawSymbolCanvas(cell.item.value, code);
    if (symbol.canvas) {
      drawSymbolCrisp(ctx, symbol.canvas, x + qz, y + qz, codeW, codeH, preserveAspect);
    } else {
      drawErrorPlaceholder(ctx, x + qz, y + qz, codeW, codeH, fontSizePx);
    }

    if (code.showLabel && labelH > 0) {
      const caption = cell.item.label || cell.item.value;
      drawLabelText(
        ctx,
        caption,
        x + cw / 2,
        y + qz + codeH + qz * 0.25 + labelH / 2,
        cw - Math.max(4, qz * 0.5),
        fontSizePx
      );
    }
  }

  return canvas;
}
