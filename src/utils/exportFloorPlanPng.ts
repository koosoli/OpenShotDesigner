/**
 * Serializes an SVG element to a PNG download.
 * Used by the Export & Print studio for the 2D floor plan blueprint.
 */
export function exportSvgAsPng(
  svg: SVGSVGElement,
  opts: {
    scale?: number;
    fileName: string;
    title: string;
    subtitle: string;
    meta?: string[];
    /** Production logo (data URL) drawn at the left of the title block. */
    logo?: string;
  }
): void {
  void renderSvgToPngBytes(svg, opts).then((bytes) => {
    if (!bytes) return;
    const link = document.createElement('a');
    link.download = opts.fileName;
    link.href = `data:image/png;base64,${bytesToBase64(bytes)}`;
    link.click();
  });
}

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

/** Render the blueprint (with title block) to PNG bytes, or null when impossible. */
export function renderSvgToPngBytes(
  svg: SVGSVGElement,
  opts: {
    scale?: number;
    title: string;
    subtitle: string;
    stampTitle?: boolean;
    includeDrawingBounds?: boolean;
    meta?: string[];
    /** Production logo (data URL) drawn at the left of the title block. */
    logo?: string;
  }
): Promise<Uint8Array | null> {
  const rect = svg.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return Promise.resolve(null);
  const viewBox = svg.getAttribute('viewBox')?.trim().split(/\s+/).map(Number);
  const drawing = opts.includeDrawingBounds ? svg.getBBox?.() : undefined;
  if (viewBox && drawing && drawing.width > 0 && drawing.height > 0) {
    const minX = Math.min(viewBox[0], drawing.x - 8);
    const minY = Math.min(viewBox[1], drawing.y - 8);
    viewBox[2] = Math.max(viewBox[0] + viewBox[2], drawing.x + drawing.width + 8) - minX;
    viewBox[3] = Math.max(viewBox[1] + viewBox[3], drawing.y + drawing.height + 8) - minY;
    viewBox[0] = minX;
    viewBox[1] = minY;
  }
  const fitViewBox = opts.stampTitle === false && viewBox && viewBox[2] > 0 && viewBox[3] > 0;
  const width = fitViewBox ? viewBox[2] : rect.width;
  const height = fitViewBox ? viewBox[3] : rect.height;
  const scale = fitViewBox ? 2400 / Math.max(width, height) : opts.scale || 2;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  if (fitViewBox) clone.setAttribute('viewBox', viewBox.join(' '));
  if (fitViewBox && drawing) {
    const grid = clone.querySelector('[data-print-grid]');
    grid?.setAttribute('x', String(viewBox[0]));
    grid?.setAttribute('y', String(viewBox[1]));
    grid?.setAttribute('width', String(width));
    grid?.setAttribute('height', String(height));
  }
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

  // Inline the Tailwind font utilities used by the export SVG so they survive
  // serialization to a standalone image (external CSS is not applied to it).
  const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  styleEl.textContent =
    '.font-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}' +
    '.font-black{font-weight:900}' +
    '.font-bold{font-weight:700}' +
    '.font-semibold{font-weight:600}' +
    '.font-medium{font-weight:500}';
  clone.insertBefore(styleEl, clone.firstChild);

  /** Draw the stamped title block, with the production logo when there is one. */
  const drawTitleBlock = (
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    logo: HTMLImageElement | null
  ) => {
    const barH = Math.round(70 * scale);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, barH);

    let textX = Math.round(16 * scale);
    if (logo) {
      const logoH = Math.round(44 * scale);
      const logoW = Math.round((logo.width / (logo.height || 1)) * logoH);
      const logoX = Math.round(16 * scale);
      ctx.drawImage(logo, logoX, Math.round((barH - logoH) / 2), logoW, logoH);
      textX = logoX + logoW + Math.round(14 * scale);
    }

    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(17 * scale)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(opts.title, textX, Math.round(24 * scale));

    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 ${Math.round(11 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(opts.subtitle, textX, Math.round(47 * scale));
    if (opts.meta && opts.meta.length > 0) {
      ctx.fillText(opts.meta.join('  •  '), textX, Math.round(61 * scale));
    }
  };

  const loadImage = (src: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      // A logo that fails to load must not cost the user their export.
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const canvasToBytes = (canvas: HTMLCanvasElement): Promise<Uint8Array | null> =>
    new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(null);
          return;
        }
        blob.arrayBuffer().then(
          (buffer) => resolve(new Uint8Array(buffer)),
          () => resolve(null),
        );
      }, 'image/png');
    });

  return (async () => {
    // When loaded as an image the SVG cannot read external media, even local blob URLs.
    await Promise.all([...clone.querySelectorAll('image')].map(async (node) => {
      const url = node.getAttribute('href') ?? node.getAttribute('xlink:href');
      if (!url?.startsWith('blob:')) return;
      try {
        const response = await fetch(url);
        if (!response.ok) return;
        const blob = await response.blob();
        const encoded = bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
        node.setAttribute('href', `data:${blob.type};base64,${encoded}`);
        node.removeAttributeNS('http://www.w3.org/1999/xlink', 'href');
      } catch {
        // A missing reference image need not cancel the blueprint.
      }
    }));
    const xml = new XMLSerializer().serializeToString(clone);
    const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml));
    if (!img) return null;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Stamp a production title block along the top of the image.
    if (opts.stampTitle !== false) {
      drawTitleBlock(ctx, canvas, opts.logo ? await loadImage(opts.logo) : null);
    }
    return canvasToBytes(canvas);
  })();
}
