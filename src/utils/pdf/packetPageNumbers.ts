import { degrees, rgb, StandardFonts, type PDFDocument, type PDFPage } from 'pdf-lib';
import { printPageLabel } from '../../domain/printing/presentation';

function stampPosition(page: PDFPage, width: number) {
  const box = page.getCropBox();
  const angle = (page.getRotation().angle % 360 + 360) % 360;
  const viewWidth = angle % 180 === 0 ? box.width : box.height;
  const x = Math.max(2, viewWidth - Math.min(34, viewWidth * .06) - width);
  const y = 16;
  if (angle === 90) return { x: box.x + box.width - y, y: box.y + x, rotate: degrees(angle) };
  if (angle === 180) return { x: box.x + box.width - x, y: box.y + box.height - y, rotate: degrees(angle) };
  if (angle === 270) return { x: box.x + y, y: box.y + box.height - x, rotate: degrees(angle) };
  return { x: box.x + x, y: box.y + y, rotate: degrees(0) };
}

export async function stampPacketPageNumbers(doc: PDFDocument, startPage = 1) {
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = 8;
  const pages = doc.getPages();
  pages.forEach((page, index) => {
    const text = printPageLabel(index, pages.length, startPage);
    page.drawText(text, {
      ...stampPosition(page, font.widthOfTextAtSize(text, size)),
      font, size, color: rgb(.36, .36, .36),
    });
  });
}
