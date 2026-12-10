export interface PrintPreview {
  source: string;
  width: number;
  height: number;
}

export async function openPrintPreview(bytes: Uint8Array) {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: bytes.slice() });
  let source;
  try {
    source = await task.promise;
  } catch (error) {
    await task.destroy();
    throw error;
  }
  return {
    pages: source.numPages,
    close: () => task.destroy(),
    async render(pageNumber: number): Promise<PrintPreview> {
      const page = await source.getPage(pageNumber);
      const original = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1100 / Math.max(original.width, original.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      try {
        await page.render({ canvas, viewport }).promise;
        return { source: canvas.toDataURL('image/png'), width: original.width, height: original.height };
      } finally {
        page.cleanup();
      }
    },
  };
}

export type PrintPreviewSource = Awaited<ReturnType<typeof openPrintPreview>>;
