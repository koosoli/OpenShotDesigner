import { describe, expect, it } from 'vitest';
import { planScheduleRowsImport } from '../scheduling/scheduleFileImport';
import { materializeScheduleImport } from '../scheduling/scheduleCsvImport';

const scenes = [
  { id: 's1', sceneNumber: '1' },
  { id: 's2', sceneNumber: '2' },
];

describe('planScheduleRowsImport (Jamie, 2026-12-30: Excel/Word 导入排期通告单）', () => {
  it('recognises a Chinese 统筹表 by header words and keeps unmatched scenes as text', () => {
    const rows = [
      ['拍摄日', '日期', '通告时间', '场次', '场景', '内外', '日夜', '页数', '演员'],
      ['1', '2026-01-05', '07:00', '1', '咖啡馆', '内', '日', '2', '张三、李四'],
      ['1', '2026-01-05', '07:00', '99', '天台', '外', '夜', '1.5', '王五'],
      ['2', '2026年1月6日', '08:30', '2', '办公室', '内', '日', '3', '张三'],
    ];
    const plan = planScheduleRowsImport(rows, scenes);
    expect(plan.recognizedFields).toEqual(expect.arrayContaining(
      ['day', 'date', 'call', 'scene', 'location', 'intExt', 'dayNight', 'pages', 'cast']));
    expect(plan.days.map((day) => [day.name, day.date, day.crewCall, day.entries.length]))
      .toEqual([['Day 1', '2026-01-05', '07:00', 2], ['Day 2', '2026-01-06', '08:30', 1]]);
    expect(plan.sceneCount).toBe(2);
    expect(plan.unmatchedScenes).toEqual(['99']);
    const text = plan.days[0].entries[1];
    expect(text.kind).toBe('banner');
    if (text.kind === 'banner') {
      expect(text.label).toContain('第99场');
      expect(text.label).toContain('天台');
      expect(text.label).toContain('演员：王五');
    }
  });

  it('reads a Word call sheet from key-value paragraphs alone', () => {
    const plan = planScheduleRowsImport([], scenes, [
      '通告单',
      '日期：2026年1月5日',
      '通告时间：07:00',
      '收工时间：19:30',
      '拍摄地点：横店影视城',
      '演员：张三、李四',
      '场次：1、2',
      '备注：带雨具',
    ]);
    expect(plan.days).toHaveLength(1);
    expect(plan.days[0].date).toBe('2026-01-05');
    expect(plan.days[0].crewCall).toBe('07:00');
    expect(plan.days[0].plannedWrap).toBe('19:30');
    expect(plan.days[0].notes).toBe('带雨具');
    expect(plan.days[0].entries).toHaveLength(2);
    const material = materializeScheduleImport(plan, (prefix) => `${prefix}-x`);
    expect(material.days[0].plannedWrap).toBe('19:30');
    expect(material.days[0].notes).toBe('带雨具');
  });

  it('refuses out loud when nothing is recognisable', () => {
    expect(() => planScheduleRowsImport([['姓名', '职务'], ['张三', '摄影']], scenes))
      .toThrow(/No schedule table recognised/);
    expect(() => planScheduleRowsImport([['场次', '地点']], scenes))
      .toThrow(/no scene or call-sheet rows/);
  });

  it('keeps banner rows （午餐/转场） and counts skipped rows', () => {
    const rows = [
      ['场次', '场景', '演员'],
      ['1', '咖啡馆', '张三'],
      ['', '午餐', ''],
      ['', '', ''],
      ['2', '办公室', '李四'],
    ];
    const plan = planScheduleRowsImport(rows, scenes);
    expect(plan.days[0].entries.map((entry) => entry.kind)).toEqual(['scene', 'banner', 'scene']);
    const banner = plan.days[0].entries[1];
    if (banner.kind === 'banner') expect(banner.manualType).toBe('meal');
  });
});
