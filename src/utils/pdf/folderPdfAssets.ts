import { asFolderPdf, openFolderPdf } from './folderDocuments';
import { createId } from '../../domain/ids';
import type { FolderPdf } from '../../domain/printing/productionFolder';
import { assetImageStore } from '../assetImages';

export async function importFolderPdf(source: File): Promise<FolderPdf> {
  const file = await asFolderPdf(source);
  const name = file.name.trim() || 'Imported PDF';
  const pages = (await openFolderPdf(file)).getPageCount();
  const blob = file.type === 'application/pdf' ? file : file.slice(0, file.size, 'application/pdf');
  const asset = await assetImageStore.put(blob, { source: 'production-folder-pdf' });
  return { id: createId('folder-pdf'), name, pages, assetId: asset.id };
}

export async function readFolderPdf(pdf: FolderPdf): Promise<Uint8Array> {
  const blob = pdf.assetId ? await assetImageStore.get(pdf.assetId) : null;
  if (!blob) throw new Error(`${pdf.name} is unavailable on this device. Replace it with the original PDF to include it.`);
  return new Uint8Array(await blob.arrayBuffer());
}
