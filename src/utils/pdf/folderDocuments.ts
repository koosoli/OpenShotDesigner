import { PDFDocument } from 'pdf-lib';
import { mergePageIndices } from '../../domain/printing/mergePages';
import { bytesToBlob, safeFileName } from '../download';
import { createProductionWritingPdf } from './productionWritingPdf';

export const folderFileTypes = '.pdf,application/pdf,.docx,.canvas';
export const pdfFile = (name: string, bytes: Uint8Array) =>
  new File([bytesToBlob(bytes, 'application/pdf')], `${safeFileName(name.replace(/\.pdf$/i, ''), 'Merged documents')}.pdf`, { type: 'application/pdf' });

export async function asFolderPdf(file: File): Promise<File> {
  const title = file.name.replace(/\.[^.]+$/, '');
  if (/\.docx$/i.test(file.name)) {
    const { readWordFile } = await import('../../domain/productionWriting/wordImport');
    const blocks = await readWordFile(file);
    return pdfFile(title, await createProductionWritingPdf({ title, blocks, kind: 'notes', standalone: true, showPageNumbers: false }));
  }
  if (/\.canvas$/i.test(file.name)) {
    if (file.size > 4 * 1024 * 1024) throw new Error('Canvas boards must be under 4 MB.');
    const { canvasPdf } = await import('./jsonCanvasPdf');
    let value: unknown;
    try { value = JSON.parse(await file.text()); }
    catch { throw new Error('Invalid JSON Canvas file.'); }
    return pdfFile(title, await canvasPdf(value, title));
  }
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') return file;
  throw new Error('Choose a PDF, Word (.docx) or JSON Canvas (.canvas) file. Save legacy .doc files as .docx first.');
}

export async function openFolderPdf(file: File) {
  try {
    const document = await PDFDocument.load(await file.arrayBuffer());
    if (!document.getPageCount()) throw new Error();
    return document;
  } catch {
    throw new Error('Choose an unlocked PDF with at least one page.');
  }
}

export async function mergeDocuments(sources: readonly { document: PDFDocument; range: string }[], title: string) {
  if (!sources.length) throw new Error('Add at least one document.');
  const output = await PDFDocument.create();
  output.setTitle(title);
  for (const { document, range } of sources) {
    const pages = await output.copyPages(document, mergePageIndices(range, document.getPageCount()));
    for (const page of pages) output.addPage(page);
  }
  return output.save();
}
