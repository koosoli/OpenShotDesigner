/**
 * Lined screenplay PDF (roadmap Phase 3: script family).
 *
 * US Hollywood layout on US Letter (or A4), set in 12pt Courier throughout:
 * - 1.5" left / 1" right / 1" top-bottom margins leave exactly 6" of text,
 *   which at Courier's 10 pitch is the classic 60-column grid.
 * - The pages are the app's screenplay pages (domain/script/pagination): the
 *   industry break rules, (MORE) / (CONT'D) across dialogue breaks, dual
 *   dialogue side by side, automatic (CONT'D), locked page numbers and
 *   A-pages. So the page a breakdown or call sheet names is the page printed.
 * - Page numbers top right from page 2 (every page once pages are locked).
 * - Scene numbers print in both margins like a numbered production draft;
 *   omitted scenes print `SCENE n — OMITTED` and skip their parked body.
 *   Script notes do not print.
 * - The title-page cover prints first, alone on its own page, when the
 *   production enabled it and it carries content — mirroring TitlePageView:
 *   title a third down centred in caps, credit/author/source beneath, contact
 *   bottom-left, draft and date bottom-right. No cover is ever invented:
 *   without content the script starts on page one.
 *
 * Latin text uses standard Courier faces. Unicode text embeds bundled
 * Courier Badi faces; glyphs the font lacks print as a look-alike or `?`.
 *
 * Shot linings (the "lined" in lined script) are drawn as vertical lines in the
 * right margin, one lane per overlapping shot, with the shot number in a bubble.
 */

import {
  addPdfPage,
  createPdfDocument,
  drawDocumentHeader,
  embedProductionLogoPng,
  finalizePdfDocument,
} from './document';
import type { PdfDocumentContext, PdfOrientation, PdfPageSize } from './document';
import { buildPdfFilename } from './filenames';
import type { PdfHeaderLogo } from './document';
import { embedScriptFonts, type ScriptFonts } from './scriptFonts';
import type { ScriptTextStyle } from '../../types';
import { styleRuns, uppercaseScriptText } from '../../domain/script/editing';
import { coverageSegments, showsHighlights, showsLines, type CoverageView } from '../../domain/script/coverage';
import { hasTitlePageContent, paginateScreenplay, resolveTitlePage, screenplayLayoutOptions } from '../../domain/script';
import type { ScreenplayLayout, ScreenplayTitlePage } from '../../domain/script';
import { degrees, rgb } from 'pdf-lib';
import type { PDFPage } from 'pdf-lib';

/** One screenplay line, mirroring `ScriptLine` in minimal printable form. */
export interface LinedScriptPdfLine {
  /** The script line id — what a page lock is keyed on. */
  id?: string;
  type?: string;
  text: string;
  styles?: ScriptTextStyle[];
  sceneNumber?: string;
  omitted?: boolean;
  /** Changed in the current revision: prints the margin asterisk. */
  revised?: boolean;
  /** On a character cue: sets the speech beside the one before it. */
  dual?: boolean;
}

export interface LinedScriptPdfInput {
  showPageNumbers?: boolean;
  productionTitle: string;
  /** Scope line, e.g. "White draft - 2026-09-04". */
  subtitle?: string;
  lines: LinedScriptPdfLine[];
  /** True prints a DRAFT watermark; a string prints that label instead. */
  draft?: boolean | string;
  /** Explicit lifecycle alternative to `draft`. */
  isDraft?: boolean;
  /** Paper and automatic (CONT'D), as the project sets them. */
  layout?: ScreenplayLayout;
  /** Overrides the paper from `layout`. */
  pageSize?: PdfPageSize;
  orientation?: PdfOrientation;
  generatedAt?: Date;
  confidentialityLine?: string;
  /** Raw PNG bytes for the production logo; corrupt bytes print logo-less. */
  logoPngBytes?: Uint8Array;
  /** Locked page per line id (needs `id` on the lines): numbers and A-pages as on screen. */
  pageLock?: Record<string, number>;
  /**
   * Explicit page starts ("12", "12A") by the index of the line that starts
   * each one, for callers without line ids. Wins over `pageLock`.
   */
  pageStarts?: Array<{ lineIndex: number; label: string }>;
  /** The screenplay cover. Prints first, on its own page, only when enabled
   * and carrying content — never invented, never a blank page. */
  titlePage?: ScreenplayTitlePage;
  /** Stands in for a blank cover title, like the editor does. */
  scriptTitle?: string;
  /** Set character cues in bold (off by default, per Hollywood standard). */
  boldCharacters?: boolean;
  /** Print scene numbers in both margins (on by default, like a numbered production draft). */
  showSceneNumbers?: boolean;
  /** Shot linings drawn in the right margin; lines need `id`s to be found. */
  marks?: LinedScriptPdfMark[];
  /** Coverage as highlighted words, lining lines (the default), both or neither. */
  coverage?: CoverageView;
}

/** One shot's lining: a vertical line beside the lines it covers, with its number in a bubble. */
export interface LinedScriptPdfMark {
  startLineId: string;
  endLineId: string;
  label: string;
  /** Character offsets inside the first / last line, for highlighting part of a line. */
  startOffset?: number;
  endOffset?: number;
  /** Stroke colour, #rrggbb. */
  color?: string;
  /** The shot carries on past the end of the range: an arrowhead instead of a crossbar. */
  continuesNext?: boolean;
  /** Squiggle sub-range, where the subject is out of frame. */
  wavyStartLineId?: string;
  wavyEndLineId?: string;
}

export interface LinedScriptPdfFilenameInput {
  productionTitle: string;
  date?: string;
}

/** `my-film_screenplay.pdf`. */
export const buildLinedScriptPdfFilename = (input: LinedScriptPdfFilenameInput): string =>
  buildPdfFilename({
    production: input.productionTitle,
    document: 'screenplay',
    ...(input.date === undefined ? {} : { date: input.date }),
  });

/** Courier 12pt: 10 pitch, so one column is exactly 7.2pt and 60 columns are 6". */
const COURIER_SIZE = 12;
const COURIER_CHAR_WIDTH = 7.2;
const SCRIPT_LINE_HEIGHT = 12;

/** Type style per element; the columns come from the pagination. */
const LINED_LAYOUT: Record<string, { bold: boolean; upper: boolean }> = {
  scene: { bold: true, upper: true },
  action: { bold: false, upper: false },
  character: { bold: false, upper: true },
  parenthetical: { bold: false, upper: false },
  dialogue: { bold: false, upper: false },
  transition: { bold: false, upper: true },
  shot: { bold: true, upper: true },
};

const FALLBACK_LAYOUT = { bold: false, upper: false };
const SCENE_NUMBER_SIZE = 12;

const drawSceneNumber = (
  ctx: PdfDocumentContext,
  fonts: ScriptFonts,
  page: PDFPage,
  y: number,
  sceneNumber: string,
  side: 'left' | 'right',
): void => {
  const label = fonts.clean(sceneNumber);
  const x =
    side === 'left'
      ? ctx.margins.left - fonts.bold.widthOfTextAtSize(label, SCENE_NUMBER_SIZE) - 8
      : ctx.margins.left + ctx.contentWidth + 8;
  page.drawText(label, { x, y, size: SCENE_NUMBER_SIZE, font: fonts.bold });
};

/** The revision asterisk, in the right margin beside the changed line. */
const drawRevisionMark = (ctx: PdfDocumentContext, page: PDFPage, baseline: number): void => {
  page.drawText('*', {
    x: ctx.margins.left + ctx.contentWidth + 22,
    y: baseline,
    size: 12,
    font: ctx.bold,
  });
};

const layoutFor = (type: string | undefined): { bold: boolean; upper: boolean } =>
  (type !== undefined ? LINED_LAYOUT[type] : undefined) ?? FALLBACK_LAYOUT;

/**
 * Page one's title line when no cover prints: production, "Screenplay" and the
 * scope line, small, in the top margin — the body keeps all of its lines so
 * the pages match the ones the app counts.
 */
const drawSlimHeader = (
  ctx: PdfDocumentContext,
  fonts: ScriptFonts,
  page: PDFPage,
  input: Pick<LinedScriptPdfInput, 'productionTitle' | 'subtitle' | 'lines'>,
  logo: PdfHeaderLogo | null,
): void => {
  const top = ctx.pageHeight - 30;
  const logoHeight = logo ? Math.min(24, logo.height) : 0;
  const logoWidth = logo ? (logo.width * logoHeight) / Math.max(1, logo.height) : 0;
  const textWidth = ctx.contentWidth - (logo ? logoWidth + 8 : 0) - 48;
  page.drawText(fonts.clean(input.productionTitle), {
    x: ctx.margins.left,
    y: top - 9,
    size: 10,
    font: ctx.bold,
    color: rgb(0.1, 0.1, 0.1),
    maxWidth: textWidth,
  });
  const subtitle = input.subtitle ?? `${input.lines.length} line${input.lines.length === 1 ? '' : 's'}`;
  page.drawText(fonts.clean(`Screenplay${subtitle.trim() ? ` · ${subtitle}` : ''}`), {
    x: ctx.margins.left,
    y: top - 20,
    size: 8,
    font: ctx.regular,
    color: rgb(0.35, 0.35, 0.35),
    maxWidth: textWidth,
  });
  if (logo) {
    page.drawImage(logo.image, {
      x: ctx.margins.left + ctx.contentWidth - logoWidth,
      y: top - logoHeight,
      width: logoWidth,
      height: logoHeight,
    });
  }
};

/** Centred Courier line, e.g. for the cover. */
const drawCentered = (
  page: PDFPage,
  fonts: ScriptFonts,
  ctx: PdfDocumentContext,
  text: string,
  y: number,
  opts?: { bold?: boolean; size?: number },
): void => {
  const font = opts?.bold === true ? fonts.bold : fonts.regular;
  const size = opts?.size ?? COURIER_SIZE;
  const clean = fonts.clean(text);
  page.drawText(clean, {
    x: ctx.margins.left + (ctx.contentWidth - font.widthOfTextAtSize(clean, size)) / 2,
    y,
    size,
    font,
  });
};

/**
 * The screenplay cover on its own page, mirroring TitlePageView: title a
 * third down in caps, credit/author/source beneath, contact bottom-left,
 * draft and date bottom-right. Caller guarantees content exists.
 */
const drawTitlePageCover = (
  ctx: PdfDocumentContext,
  fonts: ScriptFonts,
  page: PDFPage,
  input: Pick<LinedScriptPdfInput, 'titlePage' | 'scriptTitle'>,
): void => {
  const cover = resolveTitlePage(input.titlePage, input.scriptTitle);
  const contentTop = ctx.pageHeight - ctx.margins.top;
  const contentHeight = contentTop - ctx.margins.bottom;

  if (cover.draft) {
    page.drawText('DRAFT', {
      x: ctx.margins.left + ctx.contentWidth / 2,
      y: ctx.margins.bottom + contentHeight / 2,
      size: 72,
      font: fonts.bold,
      color: rgb(0.86, 0.15, 0.15),
      opacity: 0.13,
      rotate: degrees(-32),
    });
  }

  let y = contentTop - contentHeight * 0.34;
  drawCentered(page, fonts, ctx, cover.title.toUpperCase(), y, { bold: true });
  y -= SCRIPT_LINE_HEIGHT * 2.5;
  if (cover.credit) {
    drawCentered(page, fonts, ctx, cover.credit, y);
    y -= SCRIPT_LINE_HEIGHT * 2.5;
  }
  for (const author of cover.authors) {
    drawCentered(page, fonts, ctx, author, y);
    y -= SCRIPT_LINE_HEIGHT;
  }
  if (cover.source) {
    y -= SCRIPT_LINE_HEIGHT * 1.5;
    drawCentered(page, fonts, ctx, cover.source, y);
  }

  const bottomY = ctx.margins.bottom + SCRIPT_LINE_HEIGHT * 4;
  const smallGap = SCRIPT_LINE_HEIGHT;
  let leftY = bottomY;
  for (const line of cover.contact) {
    page.drawText(fonts.clean(line), { x: ctx.margins.left, y: leftY, size: COURIER_SIZE, font: fonts.regular });
    leftY -= smallGap;
  }
  if (cover.copyright) {
    if (cover.contact.length > 0) leftY -= smallGap;
    page.drawText(fonts.clean(cover.copyright), { x: ctx.margins.left, y: leftY, size: COURIER_SIZE, font: fonts.regular });
  }
  let rightY = bottomY;
  const drawRight = (text: string, bold = false): void => {
    const clean = fonts.clean(text);
    const font = bold ? fonts.bold : fonts.regular;
    page.drawText(clean, {
      x: ctx.margins.left + ctx.contentWidth - font.widthOfTextAtSize(clean, COURIER_SIZE),
      y: rightY,
      size: COURIER_SIZE,
      font,
    });
    rightY -= smallGap;
  };
  if (cover.draftLabel) drawRight(cover.draftLabel);
  if (cover.draft) drawRight('DRAFT', true);
  if (cover.date) drawRight(cover.date);
  if (cover.notes) {
    page.drawText(fonts.clean(cover.notes), {
      x: ctx.margins.left,
      y: ctx.margins.bottom + SCRIPT_LINE_HEIGHT,
      size: COURIER_SIZE,
      font: fonts.regular,
    });
  }
};

const LINING_START = 24; // points right of the text column, clear of scene numbers and revision marks
const LINING_PITCH = 10;

const parseColor = (hex: string | undefined) => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!match) return rgb(0.1, 0.1, 0.1);
  const n = parseInt(match[1], 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

interface PlacedMark { mark: LinedScriptPdfMark; from: number; to: number; lane: number; wavyFrom?: number; wavyTo?: number }

/** Give every lining a lane so overlapping shots stand side by side. */
const placeMarks = (marks: readonly LinedScriptPdfMark[], indexById: Map<string, number>): PlacedMark[] => {
  const ordered = marks.flatMap((mark) => {
    const a = indexById.get(mark.startLineId);
    const b = indexById.get(mark.endLineId);
    if (a === undefined || b === undefined) return [];
    const wa = mark.wavyStartLineId ? indexById.get(mark.wavyStartLineId) : undefined;
    const wb = mark.wavyEndLineId ? indexById.get(mark.wavyEndLineId) : undefined;
    return [{
      mark, from: Math.min(a, b), to: Math.max(a, b),
      ...(wa !== undefined && wb !== undefined ? { wavyFrom: Math.min(wa, wb), wavyTo: Math.max(wa, wb) } : {}),
    }];
  }).sort((x, y) => x.from - y.from || x.to - y.to);
  const laneEnds: number[] = [];
  return ordered.map((entry) => {
    let lane = laneEnds.findIndex((end) => end < entry.from);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = entry.to;
    return { ...entry, lane };
  });
};

/** Draw the pieces of each lining that fall on one page. */
const drawLinings = (
  ctx: PdfDocumentContext, fonts: ScriptFonts, page: PDFPage,
  laid: { lines: Array<{ index: number; row: number }> },
  placed: readonly PlacedMark[], laneCount: number, baselineOf: (row: number) => number,
  /** False with highlights alone: each shot keeps its numbered bubble, without the stroke. */
  strokes: boolean,
): void => {
  if (!laid.lines.length || !placed.length) return;
  const available = ctx.pageWidth - (ctx.margins.left + ctx.contentWidth + LINING_START) - 8;
  const pitch = Math.max(4, Math.min(LINING_PITCH, available / Math.max(1, laneCount)));
  const rowsByIndex = new Map<number, { top: number; bottom: number }>();
  for (const line of laid.lines) {
    const base = baselineOf(line.row);
    const range = rowsByIndex.get(line.index);
    const top = base + COURIER_SIZE - 3;
    const bottom = base - 3;
    rowsByIndex.set(line.index, range ? { top: Math.max(range.top, top), bottom: Math.min(range.bottom, bottom) } : { top, bottom });
  }
  const firstOnPage = Math.min(...laid.lines.map((line) => line.index));
  const lastOnPage = Math.max(...laid.lines.map((line) => line.index));
  for (const entry of placed) {
    if (entry.to < firstOnPage || entry.from > lastOnPage) continue;
    const covered = [...rowsByIndex.entries()].filter(([index]) => index >= entry.from && index <= entry.to);
    if (!covered.length) continue;
    const top = Math.max(...covered.map(([, r]) => r.top));
    const bottom = Math.min(...covered.map(([, r]) => r.bottom));
    const x = ctx.margins.left + ctx.contentWidth + LINING_START + entry.lane * pitch;
    const color = parseColor(entry.mark.color);
    const startsHere = entry.from >= firstOnPage && rowsByIndex.has(entry.from);
    const endsHere = entry.to <= lastOnPage && rowsByIndex.has(entry.to);
    const wavy = entry.wavyFrom !== undefined && entry.wavyTo !== undefined
      ? covered.filter(([index]) => index >= entry.wavyFrom! && index <= entry.wavyTo!) : [];
    const wavyTop = wavy.length ? Math.max(...wavy.map(([, r]) => r.top)) : undefined;
    const wavyBottom = wavy.length ? Math.min(...wavy.map(([, r]) => r.bottom)) : undefined;
    const bubble = () => {
      if (!startsHere) return;
      const label = fonts.clean(entry.mark.label);
      const size = 7;
      const width = fonts.bold.widthOfTextAtSize(label, size);
      const radius = Math.max(4.5, width / 2 + 2);
      page.drawCircle({ x, y: top + radius, size: radius, borderColor: color, borderWidth: 0.8, color: rgb(1, 1, 1) });
      page.drawText(label, { x: x - width / 2, y: top + radius - size / 3, size, font: fonts.bold, color });
    };
    if (!strokes) {
      bubble();
      continue;
    }
    const straight = (from: number, to: number) => {
      if (from - to > 0.5) page.drawLine({ start: { x, y: from }, end: { x, y: to }, thickness: 0.9, color });
    };
    if (wavyTop !== undefined && wavyBottom !== undefined) {
      straight(top, wavyTop);
      let y = wavyTop;
      let sign = 1;
      while (y - 3 > wavyBottom) {
        page.drawLine({ start: { x: x + sign * 1.8, y }, end: { x: x - sign * 1.8, y: y - 3 }, thickness: 0.9, color });
        y -= 3;
        sign = -sign;
      }
      straight(wavyBottom, bottom);
    } else {
      straight(top, bottom);
    }
    if (endsHere && !entry.mark.continuesNext) {
      page.drawLine({ start: { x: x - 3, y: bottom }, end: { x: x + 3, y: bottom }, thickness: 0.9, color });
    } else {
      // The shot carries on: an arrowhead pointing down.
      page.drawLine({ start: { x: x - 3, y: bottom + 4 }, end: { x, y: bottom }, thickness: 0.9, color });
      page.drawLine({ start: { x: x + 3, y: bottom + 4 }, end: { x, y: bottom }, thickness: 0.9, color });
    }
    bubble();
  }
};

/** Render the lined screenplay and return the finished PDF bytes. */
export const createLinedScriptPdf = async (input: LinedScriptPdfInput): Promise<Uint8Array> => {
  const layout = screenplayLayoutOptions(input.layout);
  const ctx = await createPdfDocument({
    showPageNumbers: input.showPageNumbers,
    title: `Screenplay - ${input.productionTitle}`,
    subject: 'Screenplay',
    pageSize: input.pageSize ?? (layout.paper === 'a4' ? 'A4' : 'Letter'),
    orientation: input.orientation ?? 'portrait',
    // Hollywood margins: 1.5" left / 1" right leaves exactly 6" of text,
    // which at Courier 12pt is the classic 60-column grid.
    marginsPt: { left: 108, right: 72, top: 72, bottom: 72 },
    productionTitle: input.productionTitle,
    generatedAt: input.generatedAt,
    draft: input.draft ?? input.isDraft ?? false,
    confidentialityLine: input.confidentialityLine,
  });
  const fonts = await embedScriptFonts(ctx.doc, [
    ...input.lines.map((line) => line.text), input.productionTitle, input.scriptTitle ?? '', input.subtitle ?? '',
    input.confidentialityLine ?? '', ctx.draftText ?? '', ...Object.values(input.titlePage ?? {}).filter((v): v is string => typeof v === 'string'),
  ]);
  if (fonts.regular.name !== "Courier") { ctx.regular = fonts.regular; ctx.bold = fonts.bold; ctx.sanitizeText = fonts.clean; }
  const logo = await embedProductionLogoPng(ctx.doc, input.logoPngBytes);

  const coverPrinted =
    input.titlePage?.enabled === true && hasTitlePageContent(input.titlePage, input.scriptTitle);
  if (coverPrinted) {
    drawTitlePageCover(ctx, fonts, addPdfPage(ctx), input);
  }

  if (input.lines.length === 0) {
    const page = addPdfPage(ctx);
    const headerY = coverPrinted
      ? ctx.contentTop
      : drawDocumentHeader(ctx, page, ctx.contentTop, {
          productionTitle: input.productionTitle,
          documentTitle: 'Screenplay',
          subtitle: input.subtitle ?? '0 lines',
          logo,
        });
    page.drawText(fonts.clean('No script lines yet.'), {
      x: ctx.margins.left,
      y: headerY - 12,
      size: COURIER_SIZE,
      font: fonts.regular,
    });
    return finalizePdfDocument(ctx);
  }

  // The same pages the app counts eighths and locks pages on.
  const anchors = input.pageStarts?.length
    ? new Map(input.pageStarts.map((start) => [start.lineIndex, start.label] as const))
    : undefined;
  const printLines = input.lines.map((line) => layoutFor(line.type).upper || (layout.multicam && line.type === 'action') ? uppercaseScriptText(line) : line);
  const pagination = paginateScreenplay(
    printLines.map((line, index) => ({
      id: line.id ?? `pdf-line-${index}`,
      text: line.text,
      ...(line.type ? { type: line.type } : {}),
      ...(line.omitted ? { omitted: true } : {}),
      ...(line.dual ? { dual: true } : {}),
      ...(line.sceneNumber ? { sceneNumber: line.sceneNumber } : {}),
    })),
    {
      paper: layout.paper,
      autoContd: layout.autoContd,
      multicam: layout.multicam,
      sceneContinued: layout.sceneContinued,
      ...(input.pageLock && !anchors ? { lock: input.pageLock } : {}),
      ...(anchors ? { anchors } : {}),
    },
  );
  const numberedPlainly = !anchors && !(input.pageLock && Object.keys(input.pageLock).length > 0);

  // Scene numbers as printed: the heading's own, else its position.
  const sceneNumberAt = new Map<number, string>();
  let ordinal = 0;
  input.lines.forEach((line, index) => {
    if (line.type !== 'scene') return;
    ordinal += 1;
    sceneNumberAt.set(index, line.sceneNumber || String(ordinal));
  });
  const showNumbers = input.showSceneNumbers !== false;
  const bodyTop = ctx.pageHeight - ctx.margins.top;
  const baselineOf = (row: number) => bodyTop - SCRIPT_LINE_HEIGHT * (row + 1) + 3;

  const placedMarks = input.marks?.length
    ? placeMarks(input.marks, new Map(input.lines.flatMap((line, index) => (line.id ? [[line.id, index] as const] : []))))
    : [];
  const laneCount = placedMarks.reduce((max, entry) => Math.max(max, entry.lane + 1), 0);

  const coverage = input.coverage ?? 'lines';
  const segments = showsHighlights(coverage) && input.marks?.length
    ? coverageSegments(printLines.map((line, index) => ({ ...line, id: line.id ?? `pdf-line-${index}` })), input.marks)
    : null;

  const sourceCursors = new Map<number, number>();
  pagination.pages.forEach((laid, pageIndex) => {
    const page = addPdfPage(ctx);
    if (pageIndex === 0 && !coverPrinted) {
      // Without a cover, a slim title line in the top margin names the
      // production; the body keeps every one of its lines.
      drawSlimHeader(ctx, fonts, page, input, logo);
    }
    // Page numbers top right from page 2 on; locked pages always say theirs.
    if (!(numberedPlainly && pageIndex === 0)) {
      const text = fonts.clean(`${laid.label}.`);
      page.drawText(text, {
        x: ctx.margins.left + ctx.contentWidth - fonts.regular.widthOfTextAtSize(text, COURIER_SIZE),
        y: ctx.pageHeight - 36 - COURIER_SIZE + 3,
        size: COURIER_SIZE,
        font: fonts.regular,
      });
    }
    for (const line of laid.lines) {
      const source = printLines[line.index];
      const style = layoutFor(line.type);
      const omitted = line.kind === 'omitted';
      const bold =
        omitted ||
        (line.kind === 'body' && style.bold) ||
        (line.type === 'character' && line.kind !== 'more' && input.boldCharacters === true);
      // Multi-camera scripts set their action in capitals.
      const upper = line.kind === 'body' && (style.upper || (layout.multicam && line.type === 'action'));
      const text = fonts.clean(`${upper ? line.text.toUpperCase() : line.text}${line.suffix ?? ''}`);
      const y = baselineOf(line.row);
      if (text) {
        let x = ctx.margins.left + line.col * COURIER_CHAR_WIDTH;
        // Where this printed row starts in its source paragraph.
        const start = line.kind === 'body' && source ? source.text.indexOf(line.text, sourceCursors.get(line.index) ?? 0) : -1;
        if (start >= 0) {
          sourceCursors.set(line.index, start + line.text.length);
          // Highlighter ink first, so the words print over it. As on screen: one
          // wash for the most specific shot, thin rules for the others.
          for (const segment of segments?.get(source.id ?? `pdf-line-${line.index}`) ?? []) {
            const from = Math.max(0, segment.start - start);
            const to = Math.min(line.text.length, segment.end - start);
            if (to <= from) continue;
            const box = { x: x + from * COURIER_CHAR_WIDTH, width: (to - from) * COURIER_CHAR_WIDTH };
            const top = segment.marks[segment.marks.length - 1];
            page.drawRectangle({ ...box, y: y - 3, height: SCRIPT_LINE_HEIGHT, color: parseColor(top.color), opacity: 0.24 });
            segment.marks.slice(0, -1).forEach((mark, i) => page.drawRectangle({
              ...box, y: y - 3 + i * 2, height: 1.2, color: parseColor(mark.color),
            }));
          }
        }
        if (line.kind === 'body' && source?.styles?.length) {
          if (start < 0) throw new Error('Cannot map screenplay formatting onto the printed page.');
          const spans = source.styles.map((s) => ({ ...s, start: s.start - start, end: s.end - start }));
          for (const run of styleRuns(line.text, spans)) {
            const value = fonts.clean(upper ? run.text.toUpperCase() : run.text);
            const font = run.italic ? (bold || run.bold ? fonts.boldItalic : fonts.italic) : bold || run.bold ? fonts.bold : fonts.regular;
            page.drawText(value, { x, y, size: COURIER_SIZE, font });
            const width = font.widthOfTextAtSize(value, COURIER_SIZE);
            if (run.underline) page.drawLine({ start: { x, y: y - 1.5 }, end: { x: x + width, y: y - 1.5 }, thickness: 0.6 });
            x += width;
          }
          if (line.suffix) page.drawText(fonts.clean(line.suffix), { x, y, size: COURIER_SIZE, font: bold ? fonts.bold : fonts.regular });
        } else {
          page.drawText(text, { x, y, size: COURIER_SIZE, font: bold ? fonts.bold : fonts.regular });
        }
      }
      if (showNumbers && line.first && line.type === 'scene') {
        const number = sceneNumberAt.get(line.index);
        if (number) {
          drawSceneNumber(ctx, fonts, page, y, number, 'left');
          drawSceneNumber(ctx, fonts, page, y, number, 'right');
        }
      }
      if (line.kind === 'body' && source?.revised) drawRevisionMark(ctx, page, y);
    }
    if (coverage !== 'none') drawLinings(ctx, fonts, page, laid, placedMarks, laneCount, baselineOf, showsLines(coverage));
  });

  return finalizePdfDocument(ctx);
};
