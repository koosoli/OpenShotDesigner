import { resolvePdfRasterBytes } from './imageBytes';
import { drawWritingTable, writingBlockPosition } from './writingTablePdf';
import { rgb } from 'pdf-lib';
import { writingAlignment, writingBlockSize, isWritingText, WRITING_TITLES, type WritingFont, type WritingKind, type WritingBlock, type WritingRun } from '../../domain/productionWriting/document';
import { balanceWritingHeading, wrapWritingRuns } from '../../domain/productionWriting/layout';
import { addPdfPage, createPdfDocument, drawDocumentHeader, embedProductionLogoPng, finalizePdfDocument } from './document';
import { embedWritingFonts } from './writingFonts';
import { COVER_PRESENTATIONS, coverTextMetrics, type CoverStyle } from '../../domain/productionWriting/coverPresentation';
import { coverMargins, drawWritingCoverPage } from './writingCoverPage';
import { hexToPdfRgb } from './tables';
import { DEFAULT_PHOTO_COVER, photoCoverFrame, photoCoverIncludesText, photoCoverTitle, splitPhotoCover, type PhotoCover } from '../../domain/productionWriting/photoCover';
import { photoCoverTextStart } from '../../domain/productionWriting/photoFrame';
import { drawWritingPhotoCover } from './writingPhotoCover';

export async function createProductionWritingPdf(input: {
  title: string; kind: WritingKind; blocks: WritingBlock[]; company?: string; logoPngBytes?: Uint8Array;
  font?: WritingFont; showPageNumbers?: boolean; coverStyle?: CoverStyle; photoCover?: PhotoCover;
  /** Standalone imported documents use their own title without the dossier heading. */
  standalone?: boolean;
}): Promise<Uint8Array> {
  const { kind } = input;
  const section = kind === 'cover' ? 'Production folder' : WRITING_TITLES[kind];
  const cover = kind === 'cover' && input.coverStyle ? COVER_PRESENTATIONS[input.coverStyle] : undefined;
  const photoPage = kind === 'cover' && input.coverStyle === 'photo' ? splitPhotoCover(input.blocks) : undefined;
  const titleOnPhoto = photoPage ? photoCoverTitle(photoPage.heading, input.title) : undefined;
  const photoSettings = input.photoCover ?? DEFAULT_PHOTO_COVER;
  const bodyBlocks = !photoPage ? input.blocks : photoCoverIncludesText(photoSettings) ? photoPage.body : [];
  const ctx = await createPdfDocument({
    title: input.standalone ? input.title : `${input.title} — ${section}`, subject: section, productionTitle: input.title, orientation: 'portrait',
    showPageNumbers: input.showPageNumbers,
    ...(cover ? { marginsPt: coverMargins(cover) } : {}),
  });
  const blockText = (block: WritingBlock) => isWritingText(block) ? block.runs.map(({ text }) => text).join('')
    : block.kind === 'table' ? block.rows.flat().join(' ') : '';
  const pickFont = await embedWritingFonts(ctx.doc, input.font ?? 'sans', [...input.blocks.map(blockText), titleOnPhoto ?? '']);
  const logo = photoPage ? null : await embedProductionLogoPng(ctx.doc, input.logoPngBytes);
  let page = addPdfPage(ctx);
  let y = input.standalone ? ctx.contentTop : cover ? drawWritingCoverPage(page, cover, logo) : drawDocumentHeader(ctx, page, ctx.contentTop, {
    productionTitle: input.title, documentTitle: section, subtitle: input.company, logo,
  }) - (kind === 'cover' ? 45 : 24);
  if (titleOnPhoto !== undefined) {
    await drawWritingPhotoCover(page, photoSettings, titleOnPhoto, pickFont(titleOnPhoto));
    const textStart = photoCoverTextStart(photoCoverFrame(photoSettings));
    if (textStart !== undefined && bodyBlocks.length) {
      y = (1 - textStart) * ctx.pageHeight;
      const rule = y + .02 * ctx.pageHeight;
      page.drawLine({
        start: { x: ctx.margins.left, y: rule }, end: { x: ctx.pageWidth - ctx.margins.right, y: rule },
        thickness: .7, color: hexToPdfRgb(COVER_PRESENTATIONS.photo.rule),
      });
    } else if (textStart === undefined && bodyBlocks.some((block) => !isWritingText(block) || block.runs.some(({ text }) => text.trim()))) {
      page = addPdfPage(ctx);
      y = ctx.contentTop;
    }
  }
  let number = 0;
  for (const block of bodyBlocks) {
    const fonts = pickFont(blockText(block));
    if (block.kind === 'table') {
      ({ page, y } = drawWritingTable(ctx, page, y, block, kind, fonts));
      number = 0;
      continue;
    }
    if (block.kind === 'image') {
      const resolved = await resolvePdfRasterBytes(block.assetId);
      const image = resolved && await (resolved.mimeType.includes('jpeg') ? ctx.doc.embedJpg(resolved.bytes) : ctx.doc.embedPng(resolved.bytes));
      const size = image?.scaleToFit(ctx.contentWidth * block.width, ctx.contentTop - ctx.margins.bottom - 20);
      const { x, width } = writingBlockPosition(ctx, block, kind, size?.width);
      const height = size?.height ?? 28;
      if (y - height < ctx.margins.bottom) {
        page = addPdfPage(ctx);
        y = ctx.contentTop;
      }
      if (image && size) page.drawImage(image, { x, y: y - height, ...size });
      else {
        page.drawRectangle({ x, y: y - height, width, height, borderWidth: .5, borderColor: rgb(.75, .78, .82) });
        page.drawText('Image unavailable', { x: x + 5, y: y - 16, size: 9, font: ctx.regular });
      }
      y -= height + 16;
      number = 0;
      continue;
    }
    const heading = block.kind === 'heading' || block.kind === 'subheading';
    const list = block.kind === 'bullet' || block.kind === 'numbered';
    number = block.kind === 'numbered' ? number + 1 : 0;
    const prefix = list ? block.kind === 'bullet' ? '•' : `${number}.` : '';
    const align = writingAlignment(block, kind);
    const fontFor = (run: WritingRun) => {
      const bold = heading || run.bold;
      return run.italic ? (bold ? fonts.boldItalic : fonts.italic) : (bold ? fonts.bold : fonts.regular);
    };
    const metrics = cover ? coverTextMetrics(cover, block.kind) : undefined;
    const size = metrics?.size ?? writingBlockSize(block, kind);
    const lineHeight = size * (metrics?.lineHeight ?? 1.45);
    const color = cover ? hexToPdfRgb(block.kind === 'subheading' ? cover.accent : cover.ink) : undefined;
    const inset = prefix ? fonts.regular.widthOfTextAtSize(prefix, size) + 10 : 0;
    const width = ctx.contentWidth - inset;
    const runs = block.runs.map((run) => ({ ...run, text: fonts.clean(run.text) }));
    const wrap = cover && block.kind === 'heading' ? balanceWritingHeading : wrapWritingRuns;
    const lines = wrap(runs, width, (character, run) => fontFor(run).widthOfTextAtSize(character, size));
    if (heading && y - lineHeight * 2 < ctx.margins.bottom) {
      page = addPdfPage(ctx);
      y = ctx.contentTop;
    }
    for (const [index, line] of lines.entries()) {
      if (y - lineHeight < ctx.margins.bottom) {
        page = addPdfPage(ctx);
        y = ctx.contentTop;
      }
      const offset = align === 'center' ? (width - line.width) / 2 : align === 'right' ? width - line.width : 0;
      let x = ctx.margins.left + inset + Math.max(0, offset);
      const baseline = cover ? y - size * .85 : y;
      if (prefix && index === 0) page.drawText(prefix, { x: x - inset, y: baseline, size, font: fonts.regular, color });
      for (const run of line.runs) {
        const font = fontFor(run);
        const runWidth = font.widthOfTextAtSize(run.text, size);
        page.drawText(run.text, { x, y: baseline, size, font, color });
        if (run.underline) page.drawLine({ start: { x, y: baseline - 2 }, end: { x: x + runWidth, y: baseline - 2 }, thickness: .6, color });
        x += runWidth;
      }
      y -= lineHeight;
    }
    y -= metrics?.spaceAfter ?? (list ? 2 : 5);
  }
  return input.standalone ? ctx.doc.save() : finalizePdfDocument(ctx, { skipFirstPageFooter: !!cover });
}
