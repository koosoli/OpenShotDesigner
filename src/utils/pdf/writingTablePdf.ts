import type { PDFPage } from 'pdf-lib';
import { writingAlignment, type WritingKind, type WritingTableBlock } from '../../domain/productionWriting/document';
import { wrapWritingRuns } from '../../domain/productionWriting/layout';
import { addPdfPage, type PdfDocumentContext } from './document';
import type { ScriptFonts } from './scriptFonts';
import { hexToPdfRgb } from './tables';
import { PRINT_TABLE_COLORS } from '../../domain/printing/tableAppearance';

export function writingBlockPosition(ctx: PdfDocumentContext, block: Pick<WritingTableBlock, 'align' | 'width'>, kind: WritingKind, width = ctx.contentWidth * block.width) {
  const align = writingAlignment({ kind: 'paragraph', runs: [], align: block.align }, kind);
  const extra = ctx.contentWidth - width;
  return { x: ctx.margins.left + (align === 'right' ? extra : align === 'center' ? extra / 2 : 0), width };
}

export function drawWritingTable(
  ctx: PdfDocumentContext, page: PDFPage, top: number, block: WritingTableBlock, kind: WritingKind, fonts: ScriptFonts,
): { page: PDFPage; y: number } {
  const { x, width } = writingBlockPosition(ctx, block, kind);
  const columns = block.rows[0]?.length ?? 0;
  if (!columns) return { page, y: top };
  const cellWidth = width / columns;
  const pad = Math.min(5, cellWidth / 8);
  const fontSize = Math.min(10, Math.max(6, cellWidth / 3));
  const lineHeight = fontSize * 1.35;
  let y = top;
  for (const [rowIndex, row] of block.rows.entries()) {
    const font = rowIndex === 0 ? fonts.bold : fonts.regular;
    const wrapped = row.map((cell) => wrapWritingRuns([{ text: fonts.clean(cell) }], cellWidth - pad * 2,
      (character) => font.widthOfTextAtSize(character, fontSize)).map(({ runs }) => runs.map(({ text }) => text).join('')));
    const rowLines = Math.max(...wrapped.map((lines) => lines.length), 1);
    let offset = 0;
    while (offset < rowLines) {
      const available = Math.floor((y - ctx.margins.bottom - pad * 2) / lineHeight);
      if (available < 1 || (offset === 0 && available < Math.min(rowLines, 3))) {
        page = addPdfPage(ctx);
        y = ctx.contentTop;
        continue;
      }
      const visibleLines = Math.min(rowLines - offset, available);
      const height = visibleLines * lineHeight + pad * 2;
      const fill = rowIndex === 0 ? PRINT_TABLE_COLORS.header : rowIndex % 2 === 0 ? PRINT_TABLE_COLORS.stripe : undefined;
      if (fill) page.drawRectangle({ x, y: y - height, width, height, color: hexToPdfRgb(fill) });
      page.drawLine({
        start: { x, y: y - height }, end: { x: x + width, y: y - height },
        thickness: rowIndex === 0 ? 1 : .45, color: hexToPdfRgb(PRINT_TABLE_COLORS.line),
      });
      for (let column = 0; column < columns; column += 1) {
        const left = x + column * cellWidth;
        (wrapped[column] ?? []).slice(offset, offset + visibleLines).forEach((line, index) => {
          if (line) page.drawText(line, { x: left + pad, y: y - pad - fontSize - index * lineHeight, size: fontSize, font,
            color: hexToPdfRgb(PRINT_TABLE_COLORS.ink) });
        });
      }
      offset += visibleLines;
      y -= height;
    }
  }
  return { page, y: y - 16 };
}
