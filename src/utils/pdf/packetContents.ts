import { indexStartPages } from '../../domain/printing/presentation';
import { addPdfPage, createPdfDocument, drawDocumentHeader, finalizePdfDocument } from './document';
import { drawPdfTable } from './tables';
import { sanitizePdfText } from './text';

const entriesPerPage = 30;

export async function renderPacketContents(input: {
  title: string;
  sections: { title: string; pages: number }[];
  insertionIndex: number;
  startPage?: number;
}) {
  const { title, sections, insertionIndex, startPage } = input;
  const count = Math.ceil(sections.length / entriesPerPage);
  const starts = indexStartPages(sections.map((section) => section.pages), count, insertionIndex, startPage);
  const ctx = await createPdfDocument({ title, productionTitle: title, subject: 'Contents', showPageNumbers: false });
  const label = (name: string) => {
    const text = sanitizePdfText(name.replace(/\s+/g, ' '));
    const width = ctx.contentWidth * .84 - 10;
    let end = text.length;
    while (end > 1 && ctx.regular.widthOfTextAtSize(text.slice(0, end) + '…', 9) > width) end -= 1;
    return end === text.length ? text : text.slice(0, end) + '…';
  };
  for (let first = 0; first < sections.length; first += entriesPerPage) {
    const page = addPdfPage(ctx);
    const top = drawDocumentHeader(ctx, page, ctx.contentTop, { productionTitle: title, documentTitle: 'Contents' });
    const rows = sections.slice(first, first + entriesPerPage).map((section, index) => {
      const start = starts[first + index];
      return [label(section.title), section.pages === 1 ? String(start) : `${start}–${start + section.pages - 1}`];
    });
    drawPdfTable(ctx, page, top, [
      { header: 'Section', widthFrac: .84 },
      { header: 'Page', widthFrac: .16, align: 'right' },
    ], rows, { fontSize: 9 });
  }
  return finalizePdfDocument(ctx);
}
