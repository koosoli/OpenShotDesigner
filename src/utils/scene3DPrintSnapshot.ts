import { resolvePdfImageBytes } from './pdf/imageBytes';

export interface Scene3DPrintSnapshot { bytes: Uint8Array; caption: string }
/** Export-only bytes; never enter saved project or collaboration state. */
/** `setupId` makes sure the picture is the one for that scene, never one left over from the previous scene. */
export async function readScene3DPrintSnapshot(setupId?: string): Promise<Scene3DPrintSnapshot> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const cleanup = () => { observer.disconnect(); window.clearTimeout(timeout); };
    const check = () => {
      const current = document.getElementById('print-scene3d-image');
      if (!(current instanceof HTMLImageElement) || !current.src.startsWith('data:image/png')) return;
      if (setupId && current.dataset.setupId !== setupId) return;
      cleanup();
      resolve(current);
    };
    const observer = new MutationObserver(check);
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error('The 3D snapshot is still preparing. Try the preview again.'));
    }, 10000);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    check();
  });
  await image.decode();
  const resolved = await resolvePdfImageBytes(image.src);
  if (!resolved) throw new Error('The 3D snapshot could not be decoded.');
  return { bytes: resolved.bytes, caption: image.dataset.caption ?? '3D overview' };
}
