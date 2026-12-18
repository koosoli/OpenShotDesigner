import { degrees, rgb, StandardFonts, type PDFDocument, type PDFPage } from 'pdf-lib';
import type { PageStamp } from '../../domain/printing/presentation';
import { sanitizePdfText } from './text';

const MARGIN = 24;
const LOGO_MAX_WIDTH = 120;
const LOGO_MAX_HEIGHT = 44;

/** Maps a point in the page as the viewer sees it to raw page coordinates, honouring /Rotate. */
function viewMapper(page: PDFPage) {
  const box = page.getCropBox();
  const angle = (page.getRotation().angle % 360 + 360) % 360;
  const viewWidth = angle % 180 === 0 ? box.width : box.height;
  const viewHeight = angle % 180 === 0 ? box.height : box.width;
  const map = (x: number, y: number) => {
    if (angle === 90) return { x: box.x + box.width - y, y: box.y + x };
    if (angle === 180) return { x: box.x + box.width - x, y: box.y + box.height - y };
    if (angle === 270) return { x: box.x + y, y: box.y + box.height - x };
    return { x: box.x + x, y: box.y + y };
  };
  return { map, angle, viewWidth, viewHeight };
}

export async function stampPacketPages(
  doc: PDFDocument, stamp: PageStamp, logo?: { bytes: Uint8Array; mimeType: string },
): Promise<void> {
  const footer = sanitizePdfText(stamp.footerText?.trim() ?? '');
  const watermark = sanitizePdfText(stamp.watermarkText?.trim() ?? '').toUpperCase();
  let image: Awaited<ReturnType<PDFDocument['embedPng']>> | undefined;
  if (stamp.logo && logo) {
    try { image = /png/.test(logo.mimeType) ? await doc.embedPng(logo.bytes) : await doc.embedJpg(logo.bytes); }
    catch { image = undefined; } // a broken logo must not block the print
  }
  if (!footer && !watermark && !image) return;
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = stamp.pages === 'first' ? doc.getPages().slice(0, 1) : doc.getPages();
  for (const page of pages) {
    const { map, angle, viewWidth, viewHeight } = viewMapper(page);
    if (watermark) {
      const size = Math.max(24, Math.min(96, (Math.min(viewWidth, viewHeight) * 1.15) / Math.max(4, watermark.length) * 1.6));
      const width = bold.widthOfTextAtSize(watermark, size);
      const theta = Math.PI / 4;
      // Anchor so the text's midpoint sits on the page centre after rotation.
      const x = viewWidth / 2 - (width / 2) * Math.cos(theta) + (size / 3) * Math.sin(theta);
      const y = viewHeight / 2 - (width / 2) * Math.sin(theta) - (size / 3) * Math.cos(theta);
      page.drawText(watermark, {
        ...map(x, y), font: bold, size, color: rgb(.5, .5, .5), opacity: .18, rotate: degrees(45 + angle),
      });
    }
    if (footer) {
      const size = 8;
      const width = font.widthOfTextAtSize(footer, size);
      page.drawText(footer, {
        ...map(Math.max(2, (viewWidth - width) / 2), 16), font, size, color: rgb(.36, .36, .36), rotate: degrees(angle),
      });
    }
    if (image) {
      const scale = Math.min(1, LOGO_MAX_WIDTH / image.width, LOGO_MAX_HEIGHT / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      page.drawImage(image, {
        ...map(viewWidth - MARGIN - width, viewHeight - MARGIN * 0.6 - height), width, height, rotate: degrees(angle),
      });
    }
  }
}
