import { rgb, type PDFPage } from 'pdf-lib';
import { photoTitleBox, photoImageBox, photoCoverFrame, type PhotoCover } from '../../domain/productionWriting/photoCover';
import { resolvePdfRasterBytes } from './imageBytes';
import type { ScriptFonts } from './scriptFonts';

async function cropForPrint(value: PhotoCover, aspectRatio: number): Promise<ArrayBuffer | undefined> {
  const resolved = await resolvePdfRasterBytes(value.image?.assetId, 3600);
  if (!resolved) return undefined;
  const url = URL.createObjectURL(new Blob([new Uint8Array(resolved.bytes)], { type: resolved.mimeType }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(Math.min(2200, 3200 * aspectRatio));
    canvas.height = Math.round(canvas.width / aspectRatio);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('The cover photo could not be cropped for print.');
    const { x, y, width, height } = photoImageBox(canvas.width, canvas.height, image.naturalWidth, image.naturalHeight, value.crop);
    ctx.fillStyle = '#353B43';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, x, y, width, height);
    const jpg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', .94));
    if (!jpg) throw new Error('The cover photo could not be prepared for print.');
    return await jpg.arrayBuffer();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function drawWritingPhotoCover(page: PDFPage, value: PhotoCover, title: string, fonts: ScriptFonts) {
  const layout = photoCoverFrame(value);
  const frame = {
    x: layout.x * page.getWidth(),
    y: (1 - layout.y - layout.height) * page.getHeight(),
    width: layout.width * page.getWidth(),
    height: layout.height * page.getHeight(),
  };
  page.drawRectangle({ ...frame, color: rgb(.208, .231, .263) });
  const cropped = await cropForPrint(value, frame.width / frame.height);
  if (cropped) page.drawImage(await page.doc.embedJpg(cropped), frame);
  const light = value.title.tone === 'light';
  if (light) page.drawRectangle({ ...frame, color: rgb(0, 0, 0), opacity: .20 });
  const box = photoTitleBox(fonts.clean(title), value.title, (text, size) => fonts.bold.widthOfTextAtSize(text, size), layout);
  const color = light ? rgb(1, 1, 1) : rgb(.098, .110, .129);
  box.lines.forEach((line, index) => {
    const text = line.runs.map((run) => run.text).join('');
    if (!text) return;
    page.drawText(text, {
      x: frame.x + box.x, y: frame.y + frame.height - box.y - box.size * .90 - index * box.lineHeight,
      size: box.size, font: fonts.bold, color,
    });
  });
}
