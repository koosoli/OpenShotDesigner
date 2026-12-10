import type { PDFPage } from 'pdf-lib';
import type { CoverPresentation } from '../../domain/productionWriting/coverPresentation';
import { PDF_PAGE_DIMENSIONS, type PdfHeaderLogo, type PdfMargins } from './document';
import { hexToPdfRgb } from './tables';

const a4 = PDF_PAGE_DIMENSIONS.A4;

export function coverMargins(design: CoverPresentation): Partial<PdfMargins> {
  return { left: design.left * a4.width, right: design.right * a4.width, bottom: .15 * a4.height };
}

export function drawWritingCoverPage(page: PDFPage, design: CoverPresentation, logo: PdfHeaderLogo | null): number {
  const { width, height } = page.getSize();
  page.drawRectangle({ x: 0, y: 0, width, height, color: hexToPdfRgb(design.paper) });
  for (const [x, y, w, h, tone] of design.decoration) {
    page.drawRectangle({ x: x * width, y: (1 - y - h) * height, width: w * width, height: h * height, color: hexToPdfRgb(design[tone]) });
  }
  if (logo) {
    page.drawImage(logo.image, {
      x: (1 - design.right) * width - logo.width,
      y: height * .935 - logo.height,
      width: logo.width,
      height: logo.height,
    });
  }
  return (1 - design.start) * height;
}
