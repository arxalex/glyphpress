import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import type {
  BackgroundStyle,
  BatchItem,
  CodeSettings,
  CombinedLayoutPlan,
  CombinedSettings,
  SheetLayoutPlan,
  SheetSettings,
} from '../types/batch';
import { sanitizeFileName } from './batchParser';
import {
  renderCombinedCanvas,
  renderCombinedSvg,
  renderRawSymbolCanvas,
  renderSheetPageCanvas,
  renderSingleCodeCanvas,
  renderSingleCodeSvg,
} from './barcodeRenderer';
import { isSquareSymbology, PAPER_SPECS } from './layoutEngine';

function triggerDownloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to serialize canvas to PNG'));
    }, 'image/png');
  });
}

/**
 * Exports all sheet pages into a millimeter-accurate print-ready multi-page PDF.
 */
export async function exportSheetPdf(
  plan: SheetLayoutPlan,
  code: CodeSettings,
  sheet: SheetSettings
): Promise<void> {
  const orientation = sheet.orientation === 'landscape' ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: [plan.paperWidthMm, plan.paperHeightMm],
    compress: true,
  });

  const preserveAspect = isSquareSymbology(code.category);

  for (let p = 0; p < plan.pages.length; p++) {
    if (p > 0) {
      doc.addPage([plan.paperWidthMm, plan.paperHeightMm], orientation);
    }

    const cells = plan.pages[p];
    for (const cell of cells) {
      if (sheet.showCutGuides) {
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.2);
        doc.setLineDashPattern([1.4, 1.4], 0);
        doc.rect(cell.xMm, cell.yMm, cell.cellWidthMm, cell.cellHeightMm);
        doc.setLineDashPattern([], 0);
      }

      const symbol = renderRawSymbolCanvas(cell.item.value, code);
      const codeX = cell.xMm + code.quietZoneMm;
      const codeY = cell.yMm + code.quietZoneMm;

      if (symbol.canvas) {
        const dataUrl = symbol.canvas.toDataURL('image/png');
        if (preserveAspect) {
          const ratio = Math.min(
            cell.codeWidthMm / symbol.canvas.width,
            cell.codeHeightMm / symbol.canvas.height
          );
          const drawW = symbol.canvas.width * ratio;
          const drawH = symbol.canvas.height * ratio;
          const offsetX = codeX + (cell.codeWidthMm - drawW) / 2;
          const offsetY = codeY + (cell.codeHeightMm - drawH) / 2;
          doc.addImage(dataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
        } else {
          doc.addImage(
            dataUrl,
            'PNG',
            codeX,
            codeY,
            cell.codeWidthMm,
            cell.codeHeightMm,
            undefined,
            'FAST'
          );
        }
      } else {
        doc.setDrawColor(220, 38, 38);
        doc.setFillColor(254, 242, 242);
        doc.rect(codeX, codeY, cell.codeWidthMm, cell.codeHeightMm, 'FD');
      }

      if (code.showLabel && cell.labelHeightMm > 0) {
        const caption = cell.item.label || cell.item.value;
        doc.setFont('courier', 'normal');
        doc.setFontSize(code.labelFontSizePt);
        doc.setTextColor(15, 23, 42);

        const maxTextMm = Math.max(4, cell.cellWidthMm - code.quietZoneMm * 0.5);
        let fitted = caption;
        while (fitted.length > 3 && doc.getTextWidth(fitted) > maxTextMm) {
          fitted = fitted.slice(0, -1);
        }
        if (fitted !== caption) {
          fitted = fitted.slice(0, Math.max(1, fitted.length - 1)) + '…';
        }

        const textY = codeY + cell.codeHeightMm + code.quietZoneMm * 0.25 + cell.labelHeightMm * 0.65;
        doc.text(fitted, cell.xMm + cell.cellWidthMm / 2, textY, { align: 'center' });
      }
    }
  }

  const paperLabel = PAPER_SPECS[sheet.paperId].id;
  doc.save(`glyphpress_${code.category}_${paperLabel}_${plan.pages.length}p.pdf`);
}

/**
 * Exports print sheet(s) as high-DPI PNG image(s). Single page downloads directly as PNG;
 * multi-page batches download as a single ZIP containing page_01.png, page_02.png, etc.
 */
export async function exportSheetPngs(
  plan: SheetLayoutPlan,
  code: CodeSettings,
  sheet: SheetSettings
): Promise<void> {
  const dpi = code.dpi;
  const paperLabel = PAPER_SPECS[sheet.paperId].id;

  if (plan.pages.length === 1) {
    const canvas = renderSheetPageCanvas(plan, 0, code, sheet, dpi);
    const blob = await canvasToBlob(canvas);
    triggerDownloadBlob(blob, `glyphpress_${code.category}_${paperLabel}.png`);
    return;
  }

  const zip = new JSZip();
  for (let p = 0; p < plan.pages.length; p++) {
    const canvas = renderSheetPageCanvas(plan, p, code, sheet, dpi);
    const blob = await canvasToBlob(canvas);
    const pageNum = String(p + 1).padStart(2, '0');
    zip.file(`sheet_${paperLabel}_page_${pageNum}.png`, blob);
  }

  const archive = await zip.generateAsync({ type: 'blob' });
  triggerDownloadBlob(archive, `glyphpress_${code.category}_${paperLabel}_sheets.zip`);
}

/**
 * Exports all codes in one single combined PNG or SVG image.
 */
export async function exportCombinedImage(
  plan: CombinedLayoutPlan,
  code: CodeSettings,
  combined: CombinedSettings,
  format: 'png' | 'svg'
): Promise<void> {
  if (format === 'svg') {
    const svg = renderCombinedSvg(plan, code, combined);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownloadBlob(blob, `glyphpress_${code.category}_combined_${plan.cells.length}.svg`);
    return;
  }

  const canvas = renderCombinedCanvas(plan, code, combined, 1);
  const blob = await canvasToBlob(canvas);
  triggerDownloadBlob(blob, `glyphpress_${code.category}_combined_${plan.cells.length}.png`);
}

/**
 * Downloads a single code image immediately as PNG or SVG.
 */
export async function exportSingleItem(
  item: BatchItem,
  code: CodeSettings,
  format: 'png' | 'svg',
  background: BackgroundStyle
): Promise<void> {
  const fileName = sanitizeFileName(item.value, item.index, format);

  if (format === 'svg') {
    const svg = renderSingleCodeSvg(item, code, background);
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownloadBlob(blob, fileName);
    return;
  }

  const { canvas } = renderSingleCodeCanvas(item, code, background);
  const blob = await canvasToBlob(canvas);
  triggerDownloadBlob(blob, fileName);
}

/**
 * Bundles every code as its own standalone image (PNG or SVG) inside one ZIP archive.
 */
export async function exportAllSingleZip(
  items: BatchItem[],
  code: CodeSettings,
  format: 'png' | 'svg',
  background: BackgroundStyle,
  onProgress?: (completed: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const fileName = sanitizeFileName(item.value, i, format);

    if (format === 'svg') {
      const svg = renderSingleCodeSvg(item, code, background);
      if (svg) {
        zip.file(fileName, svg);
      }
    } else {
      const { canvas } = renderSingleCodeCanvas(item, code, background);
      const blob = await canvasToBlob(canvas);
      zip.file(fileName, blob);
    }

    onProgress?.(i + 1, items.length);
  }

  const archive = await zip.generateAsync({ type: 'blob' });
  triggerDownloadBlob(archive, `glyphpress_${code.category}_${items.length}_files_${format}.zip`);
}
