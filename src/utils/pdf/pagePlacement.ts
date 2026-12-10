import { clip, endPath, popGraphicsState, pushGraphicsState, rectangle, scale as scaleOp, translate, PDFArray, PDFDict, PDFName, PDFNumber, type PDFPage } from 'pdf-lib';
import { fitPagePlacement, type PagePlacement } from '../../domain/printing/pagePlacement';
import { paperLayout, type PrintPageLayoutOverride } from '../../domain/printing/pageLayout';

function placementTransform(page: PDFPage, placement: PagePlacement) {
  const { scale, x: left, y: top } = fitPagePlacement(placement);
  const { x, y, width, height } = page.getCropBox();
  const right = 1 - left - scale;
  const bottom = 1 - top - scale;
  const angle = (page.getRotation().angle % 360 + 360) % 360;
  const offsets = angle === 90 ? [top, left] : angle === 180 ? [right, top] : angle === 270 ? [bottom, right] : [left, bottom];
  return { scale, x: offsets[0] * width + x * (1 - scale), y: offsets[1] * height + y * (1 - scale) };
}

export function placePdfContent(page: PDFPage, placement: PagePlacement) {
  const { scale, x, y } = placementTransform(page, placement);
  if (scale === 1) return;
  page.scaleContent(scale, scale);
  page.translateContent(x, y);
  transformAnnotations(page, scale, x, y);
}

export function formatPdfPage(page: PDFPage, override: PrintPageLayoutOverride | undefined) {
  if (!override) return;
  const crop = page.getCropBox();
  const { paperWidth, paperHeight, scale, swap } = paperLayout(crop.width, crop.height, page.getRotation().angle, override);
  if (!swap && scale === 1) return;
  const originX = swap ? 0 : crop.x;
  const originY = swap ? 0 : crop.y;
  const x = originX + (paperWidth - crop.width * scale) / 2 - crop.x * scale;
  const y = originY + (paperHeight - crop.height * scale) / 2 - crop.y * scale;
  if (swap) {
    page.setMediaBox(0, 0, paperWidth, paperHeight);
    page.setCropBox(0, 0, paperWidth, paperHeight);
    page.setTrimBox(0, 0, paperWidth, paperHeight);
  }
  const context = page.doc.context;
  const start = context.register(context.contentStream([
    pushGraphicsState(), translate(x, y), scaleOp(scale, scale),
    rectangle(crop.x, crop.y, crop.width, crop.height), clip(), endPath(),
  ]));
  const end = context.register(context.contentStream([popGraphicsState()]));
  page.node.normalize();
  page.node.wrapContentStreams(start, end);
  transformAnnotations(page, scale, x, y);
}

function transformAnnotations(page: PDFPage, scale: number, x: number, y: number) {
  // Keep clickable PDF links and their hit areas together after moving the content.
  const annotations = page.node.Annots();
  if (!annotations) return;
  for (let index = 0; index < annotations.size(); index += 1) {
    const annotation = annotations.lookup(index);
    if (!(annotation instanceof PDFDict)) continue;
    for (const key of ['Rect', 'QuadPoints']) {
      const coordinates = annotation.lookup(PDFName.of(key));
      if (!(coordinates instanceof PDFArray)) continue;
      for (let point = 0; point < coordinates.size(); point += 1) {
        const coordinate = coordinates.lookup(point);
        if (coordinate instanceof PDFNumber) {
          coordinates.set(point, PDFNumber.of(coordinate.asNumber() * scale + (point % 2 === 0 ? x : y)));
        }
      }
    }
  }
}
