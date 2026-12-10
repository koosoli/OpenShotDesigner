import { dayNumberToIso, type ClipSpan } from './calendarDate';
import { parseClockMinutes } from './clock';

export function shootingDayTimes(day: { crewCall?: string; plannedWrap?: string }) {
  const start = day.crewCall?.trim() || '—';
  const wrap = day.plannedWrap?.trim() || '—';
  const startMinutes = parseClockMinutes(day.crewCall);
  const wrapMinutes = parseClockMinutes(day.plannedWrap);
  const nextDay = startMinutes !== null && wrapMinutes !== null && wrapMinutes < startMinutes;
  return { start, wrap, nextDay };
}

export function timelineColumns(firstDay: number, days: number) {
  return Array.from({ length: days }, (_, index) => {
    const iso = dayNumberToIso(firstDay + index);
    const date = new Date(`${iso}T00:00:00Z`);
    const weekday = date.getUTCDay();
    return { iso, weekend: weekday === 6 || weekday === 0, date };
  });
}

export function timelinePrintWindows(spans: readonly ClipSpan[], maxDays: number): ClipSpan[] {
  const ranges = [...spans].sort((a, b) => a.start - b.start);
  const windows: ClipSpan[] = [];
  const capacity = Math.max(1, Math.floor(maxDays));
  let after = -Infinity;
  let remaining = ranges;
  while (remaining.length) {
    const start = Math.max(after, remaining[0].start);
    const last = start + capacity - 1;
    const end = remaining.reduce((latest, span) => span.start <= last ? Math.max(latest, Math.min(last, span.end)) : latest, start);
    windows.push({ start, end });
    after = end + 1;
    remaining = remaining.filter((span) => span.end >= after);
  }
  return windows;
}
