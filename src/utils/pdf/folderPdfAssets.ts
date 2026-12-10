import { PDFDocument } from 'pdf-lib';
import { createId } from '../../domain/ids';
import type { FolderPdf } from '../../domain/printing/productionFolder';
import { assetImageStore } from '../assetImages';

export async function importFolderPdf(file: File): Promise<FolderPdf> {
  const name = file.name.trim() || 'Imported PDF';
  let pages: number;
  try {
    const pdf = await PDFDocument.load(await file.arrayBuffer());
    pages = pdf.getPageCount();
    if (!pages) throw new Error('Empty PDF');
  } catch {
    throw new Error(`${name} could not be opened. Choose an unlocked PDF with at least one page.`);
  }
  const blob = file.type === 'application/pdf' ? file : file.slice(0, file.size, 'application/pdf');
  const asset = await assetImageStore.put(blob, { source: 'production-folder-pdf' });
  return { id: createId('folder-pdf'), name, pages, assetId: asset.id };
}

export async function readFolderPdf(pdf: FolderPdf): Promise<Uint8Array> {
  const blob = pdf.assetId ? await assetImageStore.get(pdf.assetId) : null;
  if (!blob) throw new Error(`${pdf.name} is unavailable on this device. Replace it with the original PDF to include it.`);
  return new Uint8Array(await blob.arrayBuffer());
}
