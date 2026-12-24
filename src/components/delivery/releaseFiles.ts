/** Release files in the asset store: stored byte for byte, never re-encoded. */
import { releaseFileExtension, releaseFileType } from '../../domain/client/release';
import { downloadBlob, safeFileName } from '../../utils/download';
import { assetImageStore } from '../../utils/assetImages';

export const storeReleaseFile = async (file: File): Promise<string> => {
  const type = releaseFileType(file);
  if (!type) throw new Error('Choose a PDF or an image (JPEG, PNG, WebP or HEIC).');
  const blob = file.type === type ? file : file.slice(0, file.size, type);
  return (await assetImageStore.put(blob, { source: 'release' })).id;
};

const load = async (assetId: string): Promise<Blob> => {
  const blob = await assetImageStore.get(assetId);
  if (!blob) throw new Error('This file is not available on this device. Attach the original again.');
  return blob;
};

export const downloadReleaseFile = async (assetId: string, name: string): Promise<void> => {
  const blob = await load(assetId);
  const stem = name.replace(/\.(pdf|jpe?g|png|webp|heic|heif)$/i, '');
  downloadBlob(blob, `${safeFileName(stem, 'release')}.${releaseFileExtension(blob.type)}`);
};

export const viewReleaseFile = async (assetId: string, name: string): Promise<void> => {
  // Opened before the await, or the browser treats it as an unrequested popup.
  const tab = window.open('', '_blank');
  try {
    const blob = await load(assetId);
    // Only known-safe types are shown in a tab of this origin.
    if (!tab || releaseFileExtension(blob.type) === 'bin') {
      tab?.close();
      await downloadReleaseFile(assetId, name);
      return;
    }
    tab.opener = null;
    const url = URL.createObjectURL(blob);
    tab.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab?.close();
    throw error;
  }
};
