/**
 * Uploading a production document file (Jamie, 2026-12-30): 文件里封面
 * 设定好，其他允许 Word/Excel/PDF 上传。Word .docx keeps its blocks,
 * Excel (.xlsx/.xls/.csv) lands as table blocks, PDF contributes its
 * extracted text as paragraphs. Scanned/image-only PDFs have no text
 * layer — that is reported, not silently imported empty.
 */
import { createId } from '../domain/ids';
import type { WritingBlock } from '../domain/productionWriting/document';
import { readScheduleFile } from './scheduleFileRead';

const paragraph = (text: string): WritingBlock => ({ kind: 'paragraph', runs: [{ text }] });

export async function readProductionFile(file: File): Promise<WritingBlock[]> {
  const name = file.name.toLowerCase();
  if (file.size > 64 * 1024 * 1024) throw new Error('Files must be under 64 MB.');
  if (name.endsWith('.docx')) {
    const { readWordFile } = await import('../domain/productionWriting/wordImport');
    return readWordFile(file);
  }
  if (/\.(xlsx|xls|csv|tsv)$/.test(name)) {
    const { rows } = await readScheduleFile(file);
    const kept = rows.filter((row) => row.some((cell) => cell.trim()));
    if (!kept.length) throw new Error('The spreadsheet has no readable rows.');
    return [{ kind: 'table', id: createId('table'), rows: kept, width: 1 }];
  }
  if (name.endsWith('.pdf')) {
    const [pdfjs, worker] = await Promise.all([
      import('pdfjs-dist/legacy/build/pdf.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    try {
      const doc = await task.promise;
      const blocks: WritingBlock[] = [];
      for (let pageNo = 1; pageNo <= doc.numPages; pageNo++) {
        const page = await doc.getPage(pageNo);
        const content = await page.getTextContent();
        let line = '';
        for (const item of content.items) {
          if (!('str' in item)) continue;
          line += item.str;
          if (item.hasEOL) {
            if (line.trim()) blocks.push(paragraph(line.trim()));
            line = '';
          } else line += ' ';
        }
        if (line.trim()) blocks.push(paragraph(line.trim()));
      }
      if (!blocks.length) {
        throw new Error('This PDF has no text layer (scanned image?), so nothing could be imported.');
      }
      return blocks;
    } finally {
      await task.destroy();
    }
  }
  throw new Error('Choose a Word (.docx), Excel (.xlsx/.xls/.csv) or PDF file.');
}
