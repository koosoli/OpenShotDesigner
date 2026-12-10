import { rgb } from 'pdf-lib';
import { buildMonthGrid } from '../../domain/scheduling';
import { dayNumberToIso, isoDayNumber, todayIso } from '../../domain/scheduling/calendarDate';
import { shootingDayTimes, timelineColumns, timelinePrintWindows } from '../../domain/scheduling/timelineColumns';
import type { CalendarPdfInput } from './calendarPdf';
import { addPdfPage, type PdfDocumentContext } from './document';
import { wrapPdfCellText } from './tables';
import type { PDFPage } from 'pdf-lib';

const ink = rgb(.12, .17, .24);
const line = rgb(.79, .83, .88);
const dayTone = rgb(.15, .55, .65);
const eventTone = rgb(.48, .23, .79);
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const eventColor = (value: string | undefined) => {
  if (!value || !/^#[\da-f]{6}$/i.test(value)) return eventTone;
  const channels = [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16) / 255);
  return rgb(channels[0], channels[1], channels[2]);
};

export function drawCalendarGraphic(
  ctx: PdfDocumentContext, firstPage: PDFPage, top: number, input: CalendarPdfInput,
): { page: PDFPage; cursorY: number } {
  const x = ctx.margins.left;
  const width = firstPage.getWidth() - x - ctx.margins.right;
  const text = (page: PDFPage, value: string, left: number, y: number, max: number, size = 9) => {
    const [first, ...rest] = wrapPdfCellText(ctx.regular, value, max, size);
    const label = rest.length ? wrapPdfCellText(ctx.regular, first, max - 10, size)[0] + '…' : first;
    page.drawText(label ?? '', { x: left, y, size, font: ctx.regular, color: ink });
  };

  if (input.mode === 'month') {
    const month = input.yearMonth || todayIso().slice(0, 7);
    const cells = buildMonthGrid(month).weeks.flat();
    const cellWidth = width / 7;
    const rowHeight = Math.min(64, (top - ctx.margins.bottom - 34) / Math.ceil(cells.length / 7));
    weekdays.forEach((day, i) => text(firstPage, day, x + i * cellWidth + 4, top - 12, cellWidth - 8));
    cells.forEach((cell, index) => {
      const col = index % 7;
      const row = Math.floor(index / 7);
      const left = x + col * cellWidth;
      const y = top - 19 - (row + 1) * rowHeight;
      firstPage.drawRectangle({ x: left, y, width: cellWidth, height: rowHeight, borderWidth: .5, borderColor: line,
        color: cell.inMonth ? rgb(1, 1, 1) : rgb(.95, .96, .97) });
      text(firstPage, cell.iso.slice(-2), left + 4, y + rowHeight - 12, cellWidth - 8);
      const labels = [
        ...input.days.filter((day) => day.date === cell.iso).map((day) => ({ title: day.name, color: dayTone })),
        ...input.events.filter((event) => event.startDate <= cell.iso && cell.iso <= (event.endDate || event.startDate))
          .map((event) => ({ title: event.title, color: eventColor(event.color) })),
      ];
      const limit = Math.max(1, Math.floor((rowHeight - 17) / 11));
      labels.slice(0, limit).forEach(({ title, color }, labelIndex) => {
        const labelY = y + rowHeight - 23 - labelIndex * 11;
        firstPage.drawRectangle({ x: left + 4, y: labelY, width: 3, height: 7, color });
        const remaining = labels.length - labelIndex;
        text(firstPage, labelIndex === limit - 1 && remaining > 1 ? `+${remaining} more` : title,
          left + 10, labelY, cellWidth - 14, 8);
      });
    });
    return { page: firstPage, cursorY: top - 28 - Math.ceil(cells.length / 7) * rowHeight };
  }

  const clips = [
    ...input.events.map((event) => ({
      title: event.title, times: null, start: isoDayNumber(event.startDate), end: isoDayNumber(event.endDate), color: eventColor(event.color),
    })),
    ...input.days.map((day) => ({ title: day.name, times: shootingDayTimes(day), start: isoDayNumber(day.date), end: isoDayNumber(day.date), color: dayTone })),
  ].flatMap(({ start, end, ...clip }) => start === null ? [] : [{ ...clip, start, end: Math.max(start, end ?? start) }])
    .sort((a, b) => a.start - b.start);
  if (!clips.length) {
    text(firstPage, 'No dated events or shooting days.', x, top - 12, width);
    return { page: firstPage, cursorY: top - 22 };
  }
  const titleWidth = width * .23;
  const timeWidth = 48;
  const axis = x + titleWidth + timeWidth * 2;
  const chartWidth = x + width - axis;
  const windows = timelinePrintWindows(clips, Math.floor(chartWidth / 38));
  let page = firstPage;
  let y = top;
  for (const [windowIndex, window] of windows.entries()) {
    if (windowIndex > 0) {
      page = addPdfPage(ctx);
      y = ctx.contentTop;
    }
    const dates = timelineColumns(window.start, window.end - window.start + 1);
    const scale = chartWidth / dates.length;
    const header = () => {
      text(page, `${dayNumberToIso(window.start)} – ${dayNumberToIso(window.end)}`, x, y - 10, titleWidth);
      y -= 14;
      page.drawRectangle({ x, y: y - 20, width, height: 20, color: rgb(.93, .95, .97) });
      text(page, 'Day / event', x + 3, y - 13, titleWidth - 8, 8);
      text(page, 'Start', x + titleWidth + 3, y - 13, timeWidth - 6, 8);
      text(page, 'Wrap', x + titleWidth + timeWidth + 3, y - 13, timeWidth - 6, 8);
      dates.forEach(({ iso }, index) => {
        text(page, iso.slice(5), axis + index * scale + 3, y - 13, scale - 5, 8);
      });
      y -= 20;
    };
    header();
    for (const clip of clips) {
      const first = Math.max(clip.start, window.start);
      const last = Math.min(clip.end, window.end);
      if (first > last) continue;
      if (y - 21 < ctx.margins.bottom) {
        page = addPdfPage(ctx);
        y = ctx.contentTop;
        header();
      }
      dates.forEach(({ weekend }, index) => {
        const left = axis + index * scale;
        if (weekend) page.drawRectangle({ x: left, y: y - 21, width: scale, height: 21, color: rgb(.96, .97, .98) });
        page.drawLine({ start: { x: left, y }, end: { x: left, y: y - 21 }, color: line, thickness: .5 });
      });
      page.drawLine({ start: { x, y: y - 21 }, end: { x: x + width, y: y - 21 }, color: line, thickness: .5 });
      text(page, clip.title, x + 3, y - 14, titleWidth - 8);
      if (clip.times) {
        text(page, clip.times.start, x + titleWidth + 3, y - 14, timeWidth - 6, 8);
        text(page, clip.times.wrap + (clip.times.nextDay ? ' +1' : ''), x + titleWidth + timeWidth + 3, y - 14, timeWidth - 6, 8);
      }
      const barX = axis + (first - window.start) * scale + 2;
      page.drawRectangle({ x: barX, y: y - 15, width: Math.max(1, (last - first + 1) * scale - 4), height: 9, color: clip.color });
      y -= 21;
    }
  }
  return { page, cursorY: y - 9 };
}
