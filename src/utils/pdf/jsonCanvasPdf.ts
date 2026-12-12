import { PDFDocument, rgb } from 'pdf-lib';
import { cardAnchor, parseCanvas, type CanvasCard } from '../../domain/printing/jsonCanvas';
import { wrapWritingRuns } from '../../domain/productionWriting/layout';
import { embedWritingFonts } from './writingFonts';
import { hexToPdfRgb } from './tables';

const palette = ['#d64c51', '#e17d30', '#d2a12c', '#35916a', '#208698', '#8054be'];
const ink = rgb(.12, .15, .22);
const white = rgb(1, 1, 1);
const tint = (color?: string) => hexToPdfRgb(color?.startsWith('#') ? color : palette[Number(color) - 1] ?? '#596aad');
const caption = (node: CanvasCard) =>
  node.type === 'file' ? `File: ${node.text}` : node.type === 'link' ? `Link: ${node.text}` : node.text;

/** Vector overview, followed by readable notes for cards that cannot fit at print scale. */
export async function canvasPdf(value: unknown, title: string) {
  const board = parseCanvas(value);
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  const fonts = await embedWritingFonts(doc, 'sans', [title, ...board.nodes.map(caption), ...board.links.map(e => e.label)]);
  const page = doc.addPage(board.width >= board.height ? [1191, 842] : [842, 1191]);
  const { width, height } = page.getSize();
  const scale = Math.min((width - 72) / board.width, (height - 110) / board.height);
  const point = ({ x, y }: { x: number; y: number }) => ({
    x: (width - board.width * scale) / 2 + (x - board.x) * scale,
    y: (height + board.height * scale) / 2 - 18 - (y - board.y) * scale,
  });
  const titleFont = fonts(title);
  page.drawText(titleFont.clean(title), { x: 36, y: height - 38, size: 16, font: titleFont.bold, color: ink });
  const notes: { label: string; text: string }[] = [];
  function drawCard(node: CanvasCard, index: number) {
    const group = node.type === 'group';
    const { x, y } = point(node);
    const w = node.width * scale;
    const h = node.height * scale;
    const color = tint(node.color);
    page.drawRectangle({ x, y: y - h, width: w, height: h, color: group ? color : white,
      opacity: group ? .08 : 1, borderWidth: 1.2, borderColor: color });
    if (!group) page.drawRectangle({ x, y: y - h, width: Math.min(4, w), height: h, color });
    const text = caption(node);
    if (!text) return;
    const face = fonts(text);
    const font = group ? face.bold : face.regular;
    const size = Math.min(26, Math.max(9, scale * 16));
    if (w < 40 || h < 12 + size * 1.3) {
      notes.push({ label: `${node.type} ${index + 1}`, text });
      if (w >= 20 && h >= 10) page.drawText(`${index + 1}`, { x: x + 5, y: y - 9, size: 7, font: fonts('').bold, color: ink });
      return;
    }
    const lines = wrapWritingRuns([{ text: face.clean(text) }], Math.max(1, w - 20), c => font.widthOfTextAtSize(c, size));
    const capacity = Math.max(0, Math.min(group ? 1 : Infinity, Math.floor((h - 12) / (size * 1.3))));
    const overflow = lines.length > capacity;
    if (overflow) notes.push({ label: `${node.type} ${index + 1}`, text });
    const visible = lines.slice(0, overflow ? capacity - 1 : capacity).map(line => line.runs.map(r => r.text).join(''));
    if (overflow) visible.push(`[${index + 1}]`);
    visible.forEach((line, i) => {
      const lineSize = overflow && i === visible.length - 1 ? Math.min(size, 8) : size;
      if (line) page.drawText(line, { x: x + 10, y: y - 6 - size * (1 + i * 1.3), font, size: lineSize, color: ink });
    });
  }
  board.nodes.forEach((node, i) => { if (node.type === 'group') drawCard(node, i); });
  for (const [i, edge] of board.links.entries()) {
    const start = point(cardAnchor(edge.from, edge.to, edge.fromSide));
    const end = point(cardAnchor(edge.to, edge.from, edge.toSide));
    const color = tint(edge.color);
    page.drawLine({ start, end, thickness: 1.6, color });
    function arrow(tip: typeof start, tail: typeof start) {
      const direction = Math.atan2(tail.y - tip.y, tail.x - tip.x);
      for (const a of [direction - .45, direction + .45]) {
        page.drawLine({ start: tip, end: { x: tip.x + 8 * Math.cos(a), y: tip.y + 8 * Math.sin(a) }, thickness: 2, color });
      }
    }
    if (edge.fromArrow) arrow(start, end);
    if (edge.toArrow) arrow(end, start);
    if (edge.label) {
      const face = fonts(edge.label);
      let label = face.clean(edge.label).replace(/\s+/g, ' ');
      if (face.regular.widthOfTextAtSize(label, 10) > 160) {
        notes.push({ label: `Connection ${i + 1}`, text: edge.label });
        label = `Connection ${i + 1}`;
      }
      const w = face.regular.widthOfTextAtSize(label, 10);
      const x = Math.max(6, Math.min(width - w - 6, (start.x + end.x - w) / 2));
      const y = (start.y + end.y) / 2;
      page.drawRectangle({ x: x - 3, y: y - 7, width: w + 6, height: 15, color: white });
      page.drawText(label, { x, y: y - 3, size: 10, font: face.regular, color: ink });
    }
  }
  board.nodes.forEach((node, i) => { if (node.type !== 'group') drawCard(node, i); });
  let sheet = page;
  let y = 0;
  for (const note of notes) {
    const face = fonts(note.text);
    const lines = wrapWritingRuns([{ text: face.clean(note.text) }], 505, c => face.regular.widthOfTextAtSize(c, 11));
    for (const [i, line] of lines.entries()) {
      const newPage = y < (i === 0 ? 85 : 46);
      if (newPage) { sheet = doc.addPage([595, 842]); y = 790; }
      if (i === 0 || newPage) {
        sheet.drawText(note.label, { x: 45, y, font: fonts('').bold, size: 12, color: ink });
        y -= 20;
      }
      sheet.drawText(line.runs.map(r => r.text).join(''), { x: 45, y, font: face.regular, size: 11, color: ink });
      y -= 16;
    }
    y -= 12;
  }
  return doc.save();
}
