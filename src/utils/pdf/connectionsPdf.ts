/**
 * Technical connections PDF: vector diagram sheets + patch lists.
 *
 * Both sheets come from the same pure domain derivation the canvas and the
 * print view use (`routeDiagramCables`, `buildConnectionPatchRows`), so paper
 * cannot disagree with the screen.
 *
 * Diagram sheets draw device boxes, signal-coloured orthogonal routes with
 * arrowheads, cable labels, a signal legend and the planning-aid disclaimer.
 * Patch list sheets draw one table row per cable with compatibility warnings
 * and long-run advisories. Lengths are only ever the explicit values someone
 * typed; missing lengths print as `---`, never as 0 or as a guess from the
 * diagram geometry. Default page is A3 landscape so the wide flows stay one
 * readable sheet.
 */
import type { PDFPage } from 'pdf-lib';
import { rgb } from 'pdf-lib';
import type { Project } from '../../types';
import {
  buildConnectionPatchRows,
  CONNECTOR_LABELS,
  CONNECTIONS_DISCLAIMER,  deviceColor,  deviceColorLegend,  diagramBounds,
  effectiveCableSignal,
  formatMeters,
  patchRowNotes,
  portAnchor,
  routeDiagramCables,
  SIGNAL_TYPE_META,
  SIGNAL_TYPE_ORDER,
} from '../../domain/connections';
import type { SignalType } from '../../domain/cable';
import type { ConnectionDiagram, ConnectionPatchRow } from '../../domain/connections';
import {
  addPdfPage,
  createPdfDocument,
  drawDocumentHeader,
  embedProductionLogoPng,
  finalizePdfDocument,
} from './document';
import type { PdfDocumentContext, PdfHeaderLogo, PdfOrientation, PdfPageSize } from './document';
import { buildPdfFilename } from './filenames';
import { drawPdfTable, hexToPdfRgb, wrapPdfCellText } from './tables';
import type { PdfTableColumn } from './tables';
import { sanitizePdfText } from './text';

export interface ConnectionsPdfInclude {
  diagrams?: boolean;
  patchLists?: boolean;
}

export interface ConnectionsPdfInput {
  productionTitle: string;
  diagrams: ConnectionDiagram[];
  /** Defaults to A3 landscape so the reference-style wide diagram stays legible. */
  pageSize?: PdfPageSize;
  orientation?: PdfOrientation;
  generatedAt?: Date;
  draft?: boolean | string;
  confidentialityLine?: string;
  showPageNumbers?: boolean;
  /** Raw PNG bytes for the production logo; corrupt bytes print logo-less. */
  logoPngBytes?: Uint8Array;
  include?: ConnectionsPdfInclude;
  /** Optional override used by tests/print packets. */
  siteLine?: string;
}

export interface ConnectionsPdfFilenameInput {
  productionTitle: string;
  diagramName?: string;
  /** `patch-list` labels the patch-list export; diagrams use the default. */
  kind?: 'diagram' | 'patch-list';
  date?: string;
}

export const buildConnectionsPdfFilename = (input: ConnectionsPdfFilenameInput): string =>
  buildPdfFilename({
    production: input.productionTitle,
    document: input.kind === 'patch-list' ? 'technical-connections-patch-list' : 'technical-connections',
    ...(input.diagramName === undefined || input.diagramName.trim() === ''
      ? {}
      : { qualifier: input.diagramName }),
    ...(input.date === undefined ? {} : { date: input.date }),
  });

const HEADER_TEXT = rgb(0.12, 0.14, 0.18);
const SUBTLE_TEXT = rgb(0.4, 0.42, 0.46);
const DEVICE_STROKE = rgb(0.16, 0.19, 0.24);
const PAGE_INK = rgb(0.15, 0.17, 0.2);

/** Truncate with an ellipsis to fit `maxWidth` at `size`. */
const fitText = (ctx: PdfDocumentContext, text: string, size: number, maxWidth: number, bold = false): string => {
  const font = bold ? ctx.bold : ctx.regular;
  const clean = sanitizePdfText(text);
  if (maxWidth <= 0) return '';
  if (font.widthOfTextAtSize(clean, size) <= maxWidth) return clean;
  let end = clean.length;
  while (end > 1 && font.widthOfTextAtSize(`${clean.slice(0, end)}...`, size) > maxWidth) end -= 1;
  return `${clean.slice(0, end)}....`.slice(0, end + 3);
};

const signalRgb = (signal: keyof typeof SIGNAL_TYPE_META) =>
  hexToPdfRgb(SIGNAL_TYPE_META[signal]?.color) ?? rgb(0.35, 0.38, 0.42);

interface LegendEntry {
  key: string;
  color: ReturnType<typeof rgb>;
  label: string;
  /** Device-colour entries draw a box swatch instead of a cable line. */
  box?: boolean;
}

/** A device colour blended towards white, so the label stays readable on paper. */
const tintRgb = (hex: string, amount: number) => {
  const base = hexToPdfRgb(hex) ?? rgb(0.42, 0.45, 0.5);
  const mix = (channel: number): number => 1 - (1 - channel) * amount;
  return rgb(mix(base.red), mix(base.green), mix(base.blue));
};

const usedSignals = (diagram: ConnectionDiagram): SignalType[] => {
  const used = new Set<string>();
  for (const cable of diagram.cables) used.add(effectiveCableSignal(diagram, cable));
  return SIGNAL_TYPE_ORDER.filter((signal) => used.has(signal));
};

const legendLabel = (row: ConnectionPatchRow | undefined, signal: keyof typeof SIGNAL_TYPE_META): string => {
  const meta = SIGNAL_TYPE_META[signal];
  const connectors = row
    ? [...new Set([CONNECTOR_LABELS[row.from.connectorType], CONNECTOR_LABELS[row.to.connectorType]])].join('/')
    : '';
  return connectors ? `${meta.short} (${connectors})` : meta.short;
};

interface LegendLayout {
  rows: LegendEntry[][];
}

const layoutLegend = (ctx: PdfDocumentContext, entries: LegendEntry[], maxWidth: number): LegendLayout => {
  const rows: LegendEntry[][] = [];
  const size = 5.6;
  const swatch = 11;
  let current: LegendEntry[] = [];
  let width = 0;
  for (const entry of entries) {
    const entryWidth = swatch + ctx.regular.widthOfTextAtSize(sanitizePdfText(entry.label), size) + 9;
    if (current.length > 0 && width + entryWidth > maxWidth) {
      rows.push(current);
      current = [];
      width = 0;
    }
    current.push(entry);
    width += entryWidth;
  }
  if (current.length > 0) rows.push(current);
  return { rows };
};

const drawDiagramSheet = (
  ctx: PdfDocumentContext,
  diagram: ConnectionDiagram,
  logo: PdfHeaderLogo | null,
  siteLine?: string,
): PDFPage => {
  const page = addPdfPage(ctx);
  const rows = buildConnectionPatchRows(diagram);
  const subtitleBits = [
    diagram.description?.trim() ?? '',
    `${diagram.devices.length} device${diagram.devices.length === 1 ? '' : 's'}`,
    `${diagram.cables.length} cable${diagram.cables.length === 1 ? '' : 's'}`,
    ...(siteLine?.trim() ? [siteLine.trim()] : []),
  ].filter((bit) => bit !== '');
  const headerBottom = drawDocumentHeader(ctx, page, ctx.contentTop, {
    productionTitle: ctx.productionTitle,
    documentTitle: 'Technical Connections',
    subtitle: subtitleBits.join('  |  '),
    logo,
  });

  const left = ctx.margins.left;
  const right = ctx.pageWidth - ctx.margins.right;
  const contentWidth = right - left;

  if (diagram.devices.length === 0) {
    page.drawText(sanitizePdfText(`${diagram.name}: no devices on this diagram yet.`), {
      x: left,
      y: headerBottom - 24,
      size: 10,
      font: ctx.regular,
      color: SUBTLE_TEXT,
    });
    return page;
  }

  const rowById = new Map(rows.map((row) => [row.cableId, row] as const));
  const signals = usedSignals(diagram);
  const legendEntries: LegendEntry[] = signals.map((signal) => ({
    key: signal,
    color: signalRgb(signal),
    label: legendLabel(undefined, signal),
  }));
  // Prefer connector detail from the first cable using each signal.
  for (const entry of legendEntries) {
    const row = rows.find((candidate) => candidate.signalType === entry.key);
    if (row) entry.label = legendLabel(row, entry.key as SignalType);
  }
  for (const entry of deviceColorLegend(diagram.devices)) {
    legendEntries.push({
      key: `device:${entry.color}`,
      color: hexToPdfRgb(entry.color) ?? rgb(0.42, 0.45, 0.5),
      label: entry.label,
      box: true,
    });
  }
  const legend = layoutLegend(ctx, legendEntries, contentWidth);
  const legendRowHeight = 9;
  const disclaimerY = ctx.margins.bottom + 2;
  const legendBaseY = ctx.margins.bottom + 11;
  const contentBottom = ctx.margins.bottom + 13 + Math.max(1, legend.rows.length) * legendRowHeight;

  page.drawText(sanitizePdfText(CONNECTIONS_DISCLAIMER), {
    x: left,
    y: disclaimerY,
    size: 5.4,
    font: ctx.regular,
    color: SUBTLE_TEXT,
  });

  // Legend rows: coloured swatch + label, wrapped to the content width.
  let legendY = legendBaseY;
  if (legendEntries.length === 0) {
    page.drawText('No cables yet: signal legend appears once cables are drawn.', {
      x: left,
      y: legendY,
      size: 5.6,
      font: ctx.regular,
      color: SUBTLE_TEXT,
    });
  } else {
    for (const legendRow of legend.rows) {
      let x = left;
      for (const entry of legendRow) {
        if (entry.box) {
          page.drawRectangle({
            x,
            y: legendY - 0.8,
            width: 9.9,
            height: 5.4,
            color: entry.color,
          });
        } else {
          page.drawLine({
            start: { x, y: legendY + 1.9 },
            end: { x: x + 7, y: legendY + 1.9 },
            thickness: 1.6,
            color: entry.color,
          });
          page.drawRectangle({
            x: x + 7.5,
            y: legendY - 0.8,
            width: 2.4,
            height: 5.4,
            color: entry.color,
          });
        }
        page.drawText(sanitizePdfText(entry.label), {
          x: x + 12,
          y: legendY,
          size: 5.6,
          font: ctx.regular,
          color: PAGE_INK,
        });
        x += 11 + ctx.regular.widthOfTextAtSize(sanitizePdfText(entry.label), 5.6) + 9;
      }
      legendY -= legendRowHeight;
    }
  }

  const bounds = diagramBounds(diagram.devices, 50)!;
  const availW = contentWidth;
  const availH = headerBottom - 4 - contentBottom;
  const scale = Math.min(availW / bounds.width, availH / bounds.height);
  const drawnW = bounds.width * scale;
  const drawnH = bounds.height * scale;
  const originX = left + (availW - drawnW) / 2;
  const topY = contentBottom + (availH + drawnH) / 2;
  const px = (x: number): number => originX + (x - bounds.x) * scale;
  const py = (y: number): number => topY - (y - bounds.y) * scale;

  const routes = routeDiagramCables(diagram);

  // Routes first: cables sit under the device boxes and terminate on their edges.
  for (const cable of diagram.cables) {
    const route = routes.get(cable.id);
    if (!route || route.points.length < 2) continue;
    const signal = effectiveCableSignal(diagram, cable);
    const color = signalRgb(signal);
    const pts = route.points.map((point) => ({ x: px(point.x), y: py(point.y) }));
    for (let i = 1; i < pts.length; i++) {
      page.drawLine({
        start: pts[i - 1],
        end: pts[i],
        thickness: 1.45,
        color,
        opacity: 0.96,
      });
    }
    const tip = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const dx = tip.x - prev.x;
    const dy = tip.y - prev.y;
    const length = Math.hypot(dx, dy);
    if (length > 0.5) {
      const ux = dx / length;
      const uy = dy / length;
      const arrowLength = Math.min(5.6, Math.max(3.2, length * 0.6));
      const spread = arrowLength * 0.52;
      // Two strokes form a clean open arrowhead without relying on SVG path semantics.
      for (const side of [-1, 1]) {
        const wingX = tip.x - ux * arrowLength - uy * spread * side;
        const wingY = tip.y - uy * arrowLength + ux * spread * side;
        page.drawLine({
          start: { x: tip.x, y: tip.y },
          end: { x: wingX, y: wingY },
          thickness: 1.45,
          color,
        });
      }
    }
  }

  // Device boxes: white card, dark hairline, label + subtitle, signal-coloured ports.
  for (const device of diagram.devices) {
    const x = px(device.x);
    const y = py(device.y + device.height);
    const width = Math.max(2, px(device.x + device.width) - x);
    const height = Math.max(2, py(device.y) - y);
    const accent = deviceColor(device);
    page.drawRectangle({
      x,
      y,
      width,
      height,
      color: tintRgb(accent, 0.12),
      borderColor: hexToPdfRgb(accent) ?? DEVICE_STROKE,
      borderWidth: 1,
    });
    page.drawRectangle({
      x,
      y: y + height - 3.5,
      width,
      height: 3.5,
      color: hexToPdfRgb(accent) ?? DEVICE_STROKE,
    });

    const innerWidth = Math.max(4, width - 6);
    const label = fitText(ctx, device.label, 9, innerWidth, true);
    const labelWidth = ctx.bold.widthOfTextAtSize(label, 9);
    const hasSubtitle = !!device.subtitle?.trim();
    const centerY = y + height / 2;
    page.drawText(label, {
      x: x + Math.max(2, (width - labelWidth) / 2),
      y: hasSubtitle ? centerY + 0.9 : centerY - 3.2,
      size: 9,
      font: ctx.bold,
      color: HEADER_TEXT,
    });
    if (device.subtitle?.trim()) {
      const subtitle = fitText(ctx, device.subtitle, 5.8, innerWidth);
      const subtitleWidth = ctx.regular.widthOfTextAtSize(subtitle, 5.8);
      page.drawText(subtitle, {
        x: x + Math.max(2, (width - subtitleWidth) / 2),
        y: centerY - 7.1,
        size: 5.8,
        font: ctx.regular,
        color: SUBTLE_TEXT,
      });
    }

    for (const port of device.ports) {
      const anchor = portAnchor(device, port.id);
      if (!anchor) continue;
      const ax = px(anchor.x);
      const ay = py(anchor.y);
      const color = signalRgb(port.signalType);
      page.drawCircle({
        x: ax,
        y: ay,
        size: Math.max(1.3, Math.min(2.1, scale * 4)),
        color,
        borderColor: rgb(1, 1, 1),
        borderWidth: 0.35,
      });
      const portFontSize = 4.4;
      const rawName = port.name;
      const maxPortWidth = port.side === 'left' || port.side === 'right'
        ? Math.max(10, width * 0.62)
        : Math.max(10, width * 0.42);
      const portLabel = fitText(ctx, rawName, portFontSize, maxPortWidth);
      if (!portLabel) continue;
      const portWidth = ctx.regular.widthOfTextAtSize(portLabel, portFontSize);
      let tx = ax + 2.5;
      let ty = ay - 1.5;
      if (port.side === 'right') tx = ax - 2.5 - portWidth;
      if (port.side === 'top') {
        tx = ax - portWidth / 2;
        ty = y + height - 5.4;
      }
      if (port.side === 'bottom') {
        tx = ax - portWidth / 2;
        ty = y + 2.2;
      }
      // Keep port labels inside the box.
      tx = Math.max(x + 1.5, Math.min(x + width - portWidth - 1.5, tx));
      page.drawText(portLabel, {
        x: tx,
        y: ty,
        size: portFontSize,
        font: ctx.regular,
        color: rgb(0.22, 0.24, 0.28),
      });
    }
  }

  // Cable labels last, on small white plates. Each label tries the middle of
  // every segment (longest first) and takes the first spot that overlaps
  // neither a device nor an earlier plate; a label with no free spot is left
  // off the sheet (it is still in the patch list).
  const deviceRects = diagram.devices.map((device) => {
    const xa = px(device.x);
    const xb = px(device.x + device.width);
    const ya = py(device.y);
    const yb = py(device.y + device.height);
    return { left: Math.min(xa, xb), right: Math.max(xa, xb), bottom: Math.min(ya, yb), top: Math.max(ya, yb) };
  });
  const placedPlates: Array<{ left: number; right: number; bottom: number; top: number }> = [];
  const overlaps = (
    a: { left: number; right: number; bottom: number; top: number },
    b: { left: number; right: number; bottom: number; top: number },
  ): boolean => a.left < b.right && a.right > b.left && a.bottom < b.top && a.top > b.bottom;

  for (const cable of diagram.cables) {
    const route = routes.get(cable.id);
    if (!route || route.points.length < 2) continue;
    const row = rowById.get(cable.id);
    const labelText = row?.label ?? cable.label?.trim();
    if (!labelText) continue;
    const size = 5.3;
    const text = fitText(ctx, labelText, size, 112);
    if (!text) continue;
    const textWidth = ctx.regular.widthOfTextAtSize(text, size);
    const plateWidth = textWidth + 5;
    const segments: Array<{ x: number; y: number; length: number }> = [];
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1];
      const b = route.points[i];
      segments.push({
        x: px((a.x + b.x) / 2),
        y: py((a.y + b.y) / 2),
        length: Math.abs(px(b.x) - px(a.x)) + Math.abs(py(b.y) - py(a.y)),
      });
    }
    segments.sort((l, r) => r.length - l.length);
    let placed: { x: number; y: number } | null = null;
    for (const segment of segments) {
      const rect = {
        left: segment.x - plateWidth / 2,
        right: segment.x + plateWidth / 2,
        bottom: segment.y - 2.3,
        top: segment.y + 5.1,
      };
      if (deviceRects.some((device) => overlaps(rect, device))) continue;
      if (placedPlates.some((plate) => overlaps(rect, plate))) continue;
      placedPlates.push(rect);
      placed = segment;
      break;
    }
    if (!placed) continue;
    const mx = placed.x;
    const my = placed.y;
    const color = signalRgb(row?.signalType ?? effectiveCableSignal(diagram, cable));
    page.drawRectangle({
      x: mx - plateWidth / 2,
      y: my - 2.3,
      width: plateWidth,
      height: 7.4,
      color: rgb(1, 1, 1),
      opacity: 0.95,
      borderColor: color,
      borderOpacity: 0.55,
      borderWidth: 0.45,
    });
    page.drawText(text, {
      x: mx - textWidth / 2,
      y: my,
      size,
      font: ctx.regular,
      color: HEADER_TEXT,
    });
  }

  return page;
};

const PATCH_COLUMNS: PdfTableColumn[] = [
  { header: '#', widthFrac: 4, align: 'center' },
  { header: 'Label', widthFrac: 15 },
  { header: 'From', widthFrac: 15 },
  { header: 'To', widthFrac: 15 },
  { header: 'Signal', widthFrac: 9, align: 'center' },
  { header: 'Cable profile', widthFrac: 13 },
  { header: 'Length (m)', widthFrac: 7, align: 'center' },
  { header: 'Advisory / warnings', widthFrac: 22 },
];

const endpointText = (endpoint: ConnectionPatchRow['from']): string => {
  if (!endpoint.resolved) return `${endpoint.deviceLabel} ${endpoint.portName}`;
  return `${endpoint.deviceLabel} ${endpoint.portName} (${CONNECTOR_LABELS[endpoint.connectorType]})`;
};

const drawPatchSheet = (
  ctx: PdfDocumentContext,
  diagram: ConnectionDiagram,
  logo: PdfHeaderLogo | null,
): PDFPage => {
  const page = addPdfPage(ctx);
  const rows = buildConnectionPatchRows(diagram);
  const knownLengths = rows.filter((row) => row.lengthM !== undefined).length;
  const warningCount = rows.reduce(
    (count, row) => count + row.warnings.length + (row.advisory ? 1 : 0),
    0,
  );
  const subtitleBits = [
    diagram.name,
    `${rows.length} cable${rows.length === 1 ? '' : 's'}`,
    `${knownLengths} with entered length`,
    warningCount > 0 ? `${warningCount} warning${warningCount === 1 ? '' : 's'}` : '',
  ].filter((bit) => bit !== '');
  const headerBottom = drawDocumentHeader(ctx, page, ctx.contentTop, {
    productionTitle: ctx.productionTitle,
    documentTitle: 'Technical Connections - Patch List',
    subtitle: subtitleBits.join('  |  '),
    logo,
  });

  if (rows.length === 0) {
    page.drawText('No cables recorded on this diagram.', {
      x: ctx.margins.left,
      y: headerBottom - 22,
      size: 10,
      font: ctx.regular,
      color: SUBTLE_TEXT,
    });
    return page;
  }

  const tableRows = rows.map((row) => [
    String(row.index),
    row.label,
    endpointText(row.from),
    endpointText(row.to),
    SIGNAL_TYPE_META[row.signalType].short,
    row.profileName ?? row.profileId ?? '---',
    row.lengthM === undefined ? '---' : formatMeters(row.lengthM),
    patchRowNotes(row).join(' '),
  ]);
  const rowColors = rows.map((row) => {
    if (row.dangling) return { fill: '#fee2e2' };
    if (row.warnings.length > 0 || row.advisory) return { fill: '#fef3c7' };
    return undefined;
  });

  const result = drawPdfTable(ctx, page, headerBottom, PATCH_COLUMNS, tableRows, {
    fontSize: 7,
    headerFontSize: 7,
    cellPaddingX: 3,
    cellPaddingY: 2.5,
    rowColors,
  });

  let cursorY = result.cursorY - 10;
  let notePage = result.page;
  const drawNote = (text: string, size: number, color = PAGE_INK): void => {
    const lines = wrapPdfCellText(ctx.regular, text, ctx.contentWidth, size);
    const lineHeight = size * 1.35;
    if (cursorY - lines.length * lineHeight < ctx.margins.bottom + 4) {
      notePage = addPdfPage(ctx);
      cursorY = ctx.contentTop - 4;
    }
    lines.forEach((line, index) => {
      notePage.drawText(line, {
        x: ctx.margins.left,
        y: cursorY - size - index * lineHeight + 2,
        size,
        font: ctx.regular,
        color,
      });
    });
    cursorY -= lines.length * lineHeight + 4;
  };

  const missingLengths = rows.length - knownLengths;
  if (missingLengths > 0) {
    drawNote(
      `${missingLengths} of ${rows.length} cable${rows.length === 1 ? '' : 's'} have no entered length. Missing lengths are left blank and are never estimated from the diagram.`,
      7,
      SUBTLE_TEXT,
    );
  }
  drawNote(CONNECTIONS_DISCLAIMER, 7, SUBTLE_TEXT);

  return notePage;
};

/** Collect every diagram's patch rows, useful for CSV and tests. */
export const connectionsPatchRowsByDiagram = (
  diagrams: readonly ConnectionDiagram[],
): Array<{ diagram: ConnectionDiagram; rows: ConnectionPatchRow[] }> =>
  diagrams.map((diagram) => ({ diagram, rows: buildConnectionPatchRows(diagram) }));

/** Render the technical connections paperwork and return finished PDF bytes. */
export const createConnectionsPdf = async (input: ConnectionsPdfInput): Promise<Uint8Array> => {
  const includeDiagrams = input.include?.diagrams !== false;
  const includePatchLists = input.include?.patchLists !== false;
  const ctx = await createPdfDocument({
    title: `Technical Connections - ${input.productionTitle}`,
    subject: 'Technical connections diagrams and patch list',
    pageSize: input.pageSize ?? 'A3',
    orientation: input.orientation ?? 'landscape',
    productionTitle: input.productionTitle,
    generatedAt: input.generatedAt,
    draft: input.draft,
    confidentialityLine: input.confidentialityLine,
    showPageNumbers: input.showPageNumbers,
  });
  const logo = await embedProductionLogoPng(ctx.doc, input.logoPngBytes);

  if (input.diagrams.length === 0) {
    const page = addPdfPage(ctx);
    const headerBottom = drawDocumentHeader(ctx, page, ctx.contentTop, {
      productionTitle: input.productionTitle,
      documentTitle: 'Technical Connections',
      subtitle: 'No connection diagrams recorded',
      logo,
    });
    page.drawText('No technical connection diagrams in this production yet.', {
      x: ctx.margins.left,
      y: headerBottom - 24,
      size: 10,
      font: ctx.regular,
      color: SUBTLE_TEXT,
    });
    return finalizePdfDocument(ctx);
  }

  for (const diagram of input.diagrams) {
    if (includeDiagrams) drawDiagramSheet(ctx, diagram, logo, input.siteLine);
    if (includePatchLists) drawPatchSheet(ctx, diagram, logo);
  }
  return finalizePdfDocument(ctx);
};

/** Diagram-sheet only convenience for the canvas toolbar. */
export const createConnectionsDiagramPdf = (input: Omit<ConnectionsPdfInput, 'include'>): Promise<Uint8Array> =>
  createConnectionsPdf({ ...input, include: { diagrams: true, patchLists: false } });

/** Patch-list only convenience for the patch list toolbar. */
export const createConnectionsPatchListPdf = (input: Omit<ConnectionsPdfInput, 'include'>): Promise<Uint8Array> =>
  createConnectionsPdf({ ...input, include: { diagrams: false, patchLists: true } });

/** Map a project to the diagram input for direct PDFs from panels. */
export const projectDiagramPdfInput = (
  project: Project,
  diagrams: ConnectionDiagram[] = project.connectionDiagrams ?? [],
): Omit<ConnectionsPdfInput, 'include'> => ({
  productionTitle: project.title?.trim() || 'Untitled production',
  diagrams,
  ...(project.date && /^\d{4}-\d{2}-\d{2}$/.test(project.date) ? {} : {}),
});
