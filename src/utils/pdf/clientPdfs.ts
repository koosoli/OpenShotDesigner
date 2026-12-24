/**
 * PDFs for the story and client sections of the export studio. Content comes
 * from `domain/printing/clientDocuments`; this file only lays it out.
 */
import { resolveOnCamera } from '../../domain/client/release';
import {
  clip, endPath, popGraphicsState, pushGraphicsState, rectangle, rgb,
  type PDFImage, type PDFPage,
} from 'pdf-lib';
import type { Project } from '../../types';
import {
  approvalLine, beatOutline, bibleCharacters, briefFields, formatRunningTime, overviewModel,
  DELIVERABLE_STATUS_LABELS, RELEASE_STATUS_LABELS,
} from '../../domain/printing/clientDocuments';
import { BEAT_HEIGHT, BEAT_WIDTH, canvasList, expandAll, onCanvas } from '../../domain/story/logic';
import { layoutBoardPages, type BoardRect } from '../../domain/story/printLayout';
import type { StoryBoard } from '../../domain/story/types';
import {
  addPdfPage, createPdfDocument, drawDocumentHeader, embedProductionLogoPng, finalizePdfDocument,
  type PdfDocumentContext, type PdfHeaderLogo,
} from './document';
import { drawPdfTable, hexToPdfRgb, wrapPdfCellText } from './tables';
import { sanitizePdfText } from './text';
import { resolvePdfRasterBytes } from './imageBytes';

export type ClientSection = 'overview' | 'brief' | 'storybeats' | 'bible' | 'interviews' | 'delivery';

export interface ClientSectionInput {
  project: Project;
  productionTitle: string;
  showPageNumbers?: boolean;
  logoPngBytes?: Uint8Array;
  clientSafe?: boolean;
}

const INK = rgb(0.1, 0.1, 0.1);
const MUTED = rgb(0.4, 0.4, 0.4);
const RULE = rgb(0.72, 0.72, 0.72);

const TITLES: Record<ClientSection, string> = {
  overview: 'Overview', brief: 'Brief', storybeats: 'Story beats', bible: 'Bible',
  interviews: 'Interviews', delivery: 'Delivery & releases',
};

const embedImage = async (ctx: PdfDocumentContext, ref: string | undefined): Promise<PDFImage | undefined> => {
  const resolved = await resolvePdfRasterBytes(ref, 900);
  if (!resolved) return undefined;
  try {
    return /jpe?g/i.test(resolved.mimeType) ? await ctx.doc.embedJpg(resolved.bytes) : await ctx.doc.embedPng(resolved.bytes);
  } catch {
    return undefined;
  }
};

/** A top-down text flow with page breaks. */
class Flow {
  page!: PDFPage;
  y = 0;
  constructor(readonly ctx: PdfDocumentContext, readonly title: string, readonly logo: PdfHeaderLogo | null) {}

  newPage(documentTitle = this.title, subtitle?: string) {
    this.page = addPdfPage(this.ctx);
    this.y = drawDocumentHeader(this.ctx, this.page, this.ctx.contentTop, {
      productionTitle: this.ctx.productionTitle, documentTitle, subtitle, logo: this.logo,
    });
  }

  /** Start a fresh page unless `height` still fits. */
  ensure(height: number) {
    if (this.y - height >= this.ctx.margins.bottom) return;
    this.page = addPdfPage(this.ctx);
    this.y = this.ctx.contentTop;
  }

  gap(height = 8) { this.y -= height; }

  text(value: string, { size = 9.5, bold = false, color = INK, indent = 0, width = 0, maxLines = Infinity } = {}) {
    if (!value.trim()) return;
    const font = bold ? this.ctx.bold : this.ctx.regular;
    const room = (width || this.ctx.contentWidth) - indent;
    let lines = wrapPdfCellText(font, value, room, size);
    if (lines.length > maxLines) lines = [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1]}…`];
    for (const line of lines) {
      this.ensure(size * 1.4);
      this.y -= size * 1.4;
      this.page.drawText(line, { x: this.ctx.margins.left + indent, y: this.y + size * 0.3, size, font, color });
    }
  }

  heading(value: string, size = 12) {
    this.ensure(size + 36);
    this.gap(6);
    this.text(value, { size, bold: true });
    this.gap(3);
  }

  field(label: string, value: string, maxLines = Infinity) {
    this.ensure(30);
    this.text(label.toUpperCase(), { size: 7.5, bold: true, color: MUTED });
    this.text(value, { maxLines });
    this.gap(5);
  }

  /** One row of pictures, contain-fitted into equal boxes. */
  images(images: readonly PDFImage[], boxWidth: number, boxHeight: number) {
    if (!images.length) return;
    this.ensure(boxHeight + 6);
    this.y -= boxHeight;
    images.forEach((image, index) => {
      const scale = Math.min(boxWidth / image.width, boxHeight / image.height);
      this.page.drawImage(image, {
        x: this.ctx.margins.left + index * (boxWidth + 8), y: this.y + boxHeight - image.height * scale,
        width: image.width * scale, height: image.height * scale,
      });
    });
    this.gap(6);
  }

  swatches(colors: readonly string[]) {
    const valid = colors.flatMap((value) => {
      const color = hexToPdfRgb(value);
      return color ? [{ value, color }] : [];
    });
    if (!valid.length) return;
    this.text('BRAND COLOURS', { size: 7.5, bold: true, color: MUTED });
    this.ensure(30);
    this.y -= 30;
    valid.slice(0, 8).forEach(({ value, color }, index) => {
      const x = this.ctx.margins.left + index * 56;
      this.page.drawRectangle({ x, y: this.y + 10, width: 48, height: 18, color, borderColor: RULE, borderWidth: 0.5 });
      this.page.drawText(sanitizePdfText(value), { x, y: this.y + 1, size: 7, font: this.ctx.regular, color: MUTED });
    });
    this.gap(6);
  }
}

async function overview(flow: Flow, input: ClientSectionInput) {
  const model = overviewModel(input.project, input);
  flow.newPage();
  const cover = await embedImage(flow.ctx, input.project.coverImageId);
  if (cover) flow.images([cover], flow.ctx.contentWidth, 200);
  flow.text(model.logline, { size: 13, maxLines: 4 });
  flow.gap(10);
  // Strictly one page: every block stops when the room runs out.
  const room = () => flow.y - flow.ctx.margins.bottom > 44;
  for (const [label, value] of model.facts) if (room()) flow.field(label, value, 2);
  for (const [title, rows] of [['Deliverables', model.deliverables], ['Shooting days', model.days]] as const) {
    if (!rows.length || !room()) continue;
    flow.text(title, { size: 11, bold: true });
    let shown = 0;
    while (shown < rows.length && room()) flow.text(rows[shown++], { maxLines: 1 });
    if (shown < rows.length) flow.text(`+ ${rows.length - shown} more`, { color: MUTED });
    flow.gap(8);
  }
}

async function brief(flow: Flow, input: ClientSectionInput) {
  const { project } = input;
  flow.newPage();
  const fields = briefFields(project);
  if (!fields.length) flow.text('The brief is empty.');
  for (const [label, value] of fields) flow.field(label, value);
  flow.swatches(project.brief?.brandColors ?? []);
  flow.heading('Approval');
  flow.text(approvalLine(project) || 'Not yet approved.');
  if (!project.brief?.approval) {
    flow.gap(24);
    flow.text('Name, date, signature: ______________________________________');
  }
}

/** Arrow from the edge of one beat card to the facing edge of another, in board units. */
const arrowPath = (from: { x: number; y: number }, to: { x: number; y: number }) => {
  const forward = to.x >= from.x + BEAT_WIDTH;
  const backward = from.x >= to.x + BEAT_WIDTH;
  const down = to.y >= from.y;
  const start = forward ? [from.x + BEAT_WIDTH, from.y + BEAT_HEIGHT / 2]
    : backward ? [from.x, from.y + BEAT_HEIGHT / 2] : [from.x + BEAT_WIDTH / 2, from.y + (down ? BEAT_HEIGHT : 0)];
  const end = forward ? [to.x, to.y + BEAT_HEIGHT / 2]
    : backward ? [to.x + BEAT_WIDTH, to.y + BEAT_HEIGHT / 2] : [to.x + BEAT_WIDTH / 2, to.y + (down ? 0 : BEAT_HEIGHT)];
  const sideways = forward || backward;
  const bend = (sideways ? end[0] - start[0] : end[1] - start[1]) / 2;
  const c1 = sideways ? [start[0] + bend, start[1]] : [start[0], start[1] + bend];
  const c2 = sideways ? [end[0] - bend, end[1]] : [end[0], end[1] - bend];
  const sign = Math.sign(bend) || 1;
  const head = sideways
    ? [[end[0] - sign * 10, end[1] - 5], [end[0] - sign * 10, end[1] + 5]]
    : [[end[0] - 5, end[1] - sign * 10], [end[0] + 5, end[1] - sign * 10]];
  return { start, c1, c2, end, head };
};

function drawBoardTile(flow: Flow, board: StoryBoard, tile: BoardRect, scale: number, details: Map<string, string>) {
  const { ctx, page } = flow;
  const left = ctx.margins.left;
  const top = flow.y;
  const px = (x: number) => left + (x - tile.x) * scale;
  const py = (y: number) => top - (y - tile.y) * scale;
  page.pushOperators(
    pushGraphicsState(),
    rectangle(left - 1, top - tile.height * scale - 1, tile.width * scale + 2, tile.height * scale + 2),
    clip(), endPath(),
  );
  for (const act of board.acts) {
    page.drawRectangle({
      x: px(act.x), y: py(act.y + act.height), width: act.width * scale, height: act.height * scale,
      color: rgb(0.965, 0.97, 0.98), borderColor: RULE, borderWidth: 0.8,
    });
    page.drawText(sanitizePdfText(act.title), { x: px(act.x) + 8, y: py(act.y) - 16 * scale - 2, size: 14 * scale, font: ctx.bold, color: MUTED });
  }
  const beats = new Map(board.beats.map((beat) => [beat.id, beat]));
  // SVG paths run y-down from the anchor, which is what board coordinates do.
  const at = ([x, y]: number[]) => `${(x - tile.x) * scale} ${(y - tile.y) * scale}`;
  for (const link of board.links) {
    const from = beats.get(link.from);
    const to = beats.get(link.to);
    if (!from || !to) continue;
    const arrow = arrowPath(from, to);
    page.drawSvgPath(`M ${at(arrow.start)} C ${at(arrow.c1)} ${at(arrow.c2)} ${at(arrow.end)}`,
      { x: left, y: top, borderColor: MUTED, borderWidth: 1 });
    page.drawSvgPath(`M ${at(arrow.end)} L ${at(arrow.head[0])} L ${at(arrow.head[1])} Z`, { x: left, y: top, color: MUTED });
  }
  // Titles stay legible on a shrunk board; a card is wide enough for two lines.
  const size = Math.max(7, 12 * scale);
  for (const beat of board.beats) {
    const x = px(beat.x);
    const y = py(beat.y + BEAT_HEIGHT);
    const width = BEAT_WIDTH * scale;
    page.drawRectangle({ x, y, width, height: BEAT_HEIGHT * scale, color: rgb(1, 1, 1), borderColor: INK, borderWidth: 0.8 });
    let line = py(beat.y) - 4;
    const write = (value: string, fontSize: number, bold: boolean, max: number) => {
      if (!value) return;
      const font = bold ? ctx.bold : ctx.regular;
      const lines = wrapPdfCellText(font, value, width - 10, fontSize);
      lines.slice(0, max).forEach((text, index) => {
        line -= fontSize * 1.2;
        page.drawText(index === max - 1 && lines.length > max ? `${text.slice(0, -1)}…` : text,
          { x: x + 5, y: line, size: fontSize, font, color: bold ? INK : MUTED });
      });
    };
    write(beat.title || 'Untitled beat', size, true, 2);
    write(details.get(beat.id) ?? '', size * 0.8, false, 3);
  }
  page.pushOperators(popGraphicsState());
  flow.y = top - tile.height * scale - 8;
}

async function storyBeats(flow: Flow, input: ClientSectionInput) {
  const { project, clientSafe } = input;
  const outline = beatOutline(project, { clientSafe });
  const board = project.storyBoard;
  flow.newPage(TITLES.storybeats, outline.logline || undefined);
  if (!board || (!board.beats.length && !board.acts.length)) {
    flow.text('No beats on the story board yet.');
    return;
  }
  const details = new Map(board.beats.map((beat) => [beat.id, clientSafe ? '' : beat.notes ?? '']));
  // Paper shows every canvas, with collapsed acts opened.
  const canvases = canvasList(board);
  const drawn = canvases
    .map((canvas) => ({ title: canvas.title, board: onCanvas(expandAll(board, canvas.id), canvas.id) }))
    .filter((canvas) => canvas.board.beats.length || canvas.board.acts.length);
  drawn.forEach((canvas, canvasIndex) => {
    const name = canvases.length > 1 ? canvas.title : 'Story board';
    if (canvasIndex > 0) flow.newPage(name);
    else if (canvases.length > 1) flow.heading(name);
    const height = Math.min(flow.y, flow.ctx.contentTop - 70) - flow.ctx.margins.bottom;
    const { scale, tiles } = layoutBoardPages(canvas.board, { width: flow.ctx.contentWidth, height });
    tiles.forEach((tile, index) => {
      if (index > 0) flow.newPage(`${name} (${index + 1} of ${tiles.length})`);
      drawBoardTile(flow, canvas.board, tile, scale, details);
    });
  });
  flow.newPage('Beat list');
  for (const act of outline.acts) {
    flow.heading(act.title);
    if (!act.beats.length) flow.text('No beats.', { color: MUTED });
    for (const beat of act.beats) {
      flow.ensure(34);
      flow.text(beat.title, { bold: true });
      flow.text(beat.notes ?? '', { indent: 10 });
      flow.text([
        beat.scenes.length ? `Scenes ${beat.scenes.join(', ')}` : '',
        beat.characters.join(', '),
        beat.leadsTo.length ? `Leads to: ${beat.leadsTo.join('; ')}` : '',
      ].filter(Boolean).join('  ·  '), { size: 8, color: MUTED, indent: 10 });
      flow.gap(5);
    }
  }
  if (outline.openThreads.length) {
    flow.heading('Open threads');
    for (const title of outline.openThreads) flow.text(`• ${title}`);
  }
}

async function bible(flow: Flow, input: ClientSectionInput) {
  const { project } = input;
  flow.newPage();
  const characters = bibleCharacters(project);
  if (characters.length) flow.heading('Characters', 14);
  for (const character of characters) {
    const images: PDFImage[] = [];
    for (const id of character.imageIds.slice(0, 4)) {
      const image = await embedImage(flow.ctx, id);
      if (image) images.push(image);
    }
    flow.ensure(images.length ? 170 : 60);
    flow.heading(character.name);
    flow.images(images, (flow.ctx.contentWidth - 24) / 4, 110);
    for (const [label, value] of character.fields) flow.field(label, value);
  }
  if (project.worldNotes?.length) {
    flow.heading('World', 14);
    for (const note of project.worldNotes) {
      flow.heading(note.title, 11);
      flow.text(note.body);
    }
  }
  if (project.referenceLinks?.length) {
    flow.heading('Links', 14);
    for (const link of project.referenceLinks) {
      flow.text(link.title || link.url, { bold: true });
      flow.text(link.url, { size: 8, color: MUTED });
      flow.text(link.note ?? '');
      flow.gap(5);
    }
  }
  if (!characters.length && !project.worldNotes?.length && !project.referenceLinks?.length) flow.text('The bible is empty.');
}

/** One sheet per person, to hold in the hand during the interview. */
async function interviews(flow: Flow, input: ClientSectionInput) {
  const list = input.project.interviews ?? [];
  if (!list.length) {
    flow.newPage();
    flow.text('No interviews planned yet.');
    return;
  }
  const box = (checked: boolean) => {
    flow.page.drawRectangle({ x: flow.ctx.margins.left, y: flow.y - 12, width: 10, height: 10, borderColor: INK, borderWidth: 0.9 });
    if (checked) flow.page.drawText('X', { x: flow.ctx.margins.left + 2, y: flow.y - 10.5, size: 9, font: flow.ctx.bold });
  };
  for (const interview of list) {
    flow.newPage('Interview', [interview.name, interview.role].filter(Boolean).join(' — '));
    if (!interview.questions.length) flow.text('No questions yet.');
    let section = '';
    for (const question of interview.questions) {
      if ((question.section ?? '') !== section) {
        section = question.section ?? '';
        if (section) flow.heading(section, 11);
      }
      const indent = question.followUp ? 36 : 18;
      flow.ensure(72);
      box(!!question.asked);
      flow.text(question.mustAsk ? `[MUST ASK] ${question.text}` : question.text, { size: 10.5, bold: !!question.mustAsk, indent });
      flow.text(question.answer ?? '', { indent });
      for (let line = 0; line < (question.followUp ? 2 : 3); line += 1) {
        flow.ensure(18);
        flow.y -= 18;
        flow.page.drawLine({
          start: { x: flow.ctx.margins.left + indent, y: flow.y }, end: { x: flow.ctx.margins.left + flow.ctx.contentWidth, y: flow.y },
          thickness: 0.4, color: RULE,
        });
      }
      flow.gap(10);
    }
  }
}

async function delivery(flow: Flow, input: ClientSectionInput) {
  const { project, clientSafe } = input;
  flow.newPage(clientSafe ? 'Deliverables' : TITLES.delivery);
  const table = (headers: Array<[string, number]>, rows: string[][]) => {
    flow.ensure(60);
    const result = drawPdfTable(flow.ctx, flow.page, flow.y,
      headers.map(([header, widthFrac]) => ({ header, widthFrac })), rows);
    flow.page = result.page;
    flow.y = result.cursorY;
  };
  const deliverables = project.deliverables ?? [];
  flow.heading('Deliverables');
  if (!deliverables.length) flow.text('No deliverables listed yet.');
  else {
    table(
      [['Title', 24], ['Format', 8], ['Length', 8], ['Version', 9], ['Status', 11], ['Due', 12], ...(clientSafe ? [] : [['Notes', 28] as [string, number]])],
      deliverables.map((item) => [
        item.title, item.aspect ?? '', formatRunningTime(item.durationSeconds), item.version ?? '',
        DELIVERABLE_STATUS_LABELS[item.status], item.dueDate ?? '', ...(clientSafe ? [] : [item.notes ?? '']),
      ]),
    );
  }
  if (clientSafe) return;
  const people = resolveOnCamera(project);
  flow.heading('Release status');
  if (!people.length) flow.text('Nobody listed on camera yet.');
  else {
    table(
      [['Name', 24], ['Role', 18], ['Organisation', 18], ['Release', 13], ['Signed on', 12], ['Note', 15]],
      people.map((person) => [
        person.isGroup ? `${person.name} (group)` : person.name, person.role ?? '', person.organisation ?? '',
        RELEASE_STATUS_LABELS[person.release], person.signedOn ?? '', person.note ?? '',
      ]),
    );
  }
}

const RENDERERS: Record<ClientSection, (flow: Flow, input: ClientSectionInput) => Promise<void>> = {
  overview, brief, storybeats: storyBeats, bible, interviews, delivery,
};

export async function createClientSectionPdf(section: ClientSection, input: ClientSectionInput): Promise<Uint8Array> {
  const ctx = await createPdfDocument({
    title: `${TITLES[section]} - ${input.productionTitle}`,
    subject: TITLES[section],
    productionTitle: input.productionTitle,
    orientation: section === 'storybeats' || section === 'delivery' ? 'landscape' : 'portrait',
    showPageNumbers: input.showPageNumbers,
  });
  const logo = await embedProductionLogoPng(ctx.doc, input.logoPngBytes);
  await RENDERERS[section](new Flow(ctx, TITLES[section], logo), input);
  return finalizePdfDocument(ctx);
}
