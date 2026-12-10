import { PDFDocument } from 'pdf-lib';
import type { PagePlacement } from '../../domain/printing/pagePlacement';
import { placePdfContent } from './pagePlacement';

export async function copySectionPages(packet: PDFDocument, document: PDFDocument, placement?: PagePlacement, indices = document.getPageIndices()) {
  const pages = await packet.copyPages(document, indices);
  if (placement) pages.forEach((page) => placePdfContent(page, placement));
  return pages;
}

export async function appendSectionPages(packet: PDFDocument, bytes: Uint8Array, placement?: PagePlacement) {
  const pages = await copySectionPages(packet, await PDFDocument.load(bytes), placement);
  pages.forEach((page) => packet.addPage(page));
  return pages;
}
