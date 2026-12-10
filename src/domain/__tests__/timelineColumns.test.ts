import { describe, expect, it } from 'vitest';
import { isoDayNumber } from '../scheduling/calendarDate';
import { shootingDayTimes, timelineColumns, timelinePrintWindows } from '../scheduling/timelineColumns';

describe('production timeline columns', () => {
  it('keeps printed day columns contiguous and skips gaps between isolated periods', () => {
    expect(timelinePrintWindows([{ start: 5, end: 9 }, { start: 20, end: 20 }], 3))
      .toEqual([{ start: 5, end: 7 }, { start: 8, end: 9 }, { start: 20, end: 20 }]);
  });

  it('labels individual days and identifies weekends', () => {
    expect(timelineColumns(isoDayNumber('2026-12-11')!, 3).map(({ iso, weekend }) => [iso, weekend]))
      .toEqual([['2026-12-11', false], ['2026-12-12', true], ['2026-12-13', true]]);
  });

  it('marks a wrap after midnight and keeps unconfirmed times as written', () => {
    expect(shootingDayTimes({ crewCall: '19:30', plannedWrap: '04:00' }))
      .toEqual({ start: '19:30', wrap: '04:00', nextDay: true });
    expect(shootingDayTimes({ plannedWrap: 'TBC' }))
      .toEqual({ start: '—', wrap: 'TBC', nextDay: false });
  });
});
