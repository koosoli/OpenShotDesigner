import { describe, expect, it } from 'vitest';
import type { ScriptLine, ScriptMark } from '../../../types';
import { coverageSegments, coverageViewOf, nextCoveringMark, rebaseMarkOffsets } from '../coverage';
import { buildSceneIndex, filterScenes } from '../sceneIndex';

const line = (id: string, text: string, extra: Partial<ScriptLine> = {}): ScriptLine => ({ id, text, lineNumber: 1, ...extra });
const mark = (id: string, extra: Partial<ScriptMark>): ScriptMark => ({
  id, shotId: `shot-${id}`, startLineId: 'a', endLineId: 'a', label: id, color: '#ff0000', ...extra,
});
const byId = (lines: ScriptLine[]) => new Map(lines.map((l) => [l.id, l]));

describe('coverage', () => {
  it('cuts overlapping passages into segments that know every shot', () => {
    const lines = [line('a', 'Jenna opens the door'), line('b', 'and leaves')];
    const segments = coverageSegments(lines, [
      mark('2', { startOffset: 6, endOffset: 11 }),
      mark('1', { endLineId: 'b', endOffset: 3 }),
    ]);
    expect(segments.get('a')!.map((s) => [s.start, s.end, s.marks.map((m) => m.id)])).toEqual([
      [0, 6, ['1']], [6, 11, ['1', '2']], [11, 20, ['1']],
    ]);
    expect(segments.get('b')!.map((s) => [s.start, s.end])).toEqual([[0, 3]]);
  });

  it('skips omitted and empty lines and clamps stale offsets', () => {
    const lines = [line('a', 'abc'), line('o', 'x', { omitted: true }), line('e', ''), line('b', 'de')];
    const segments = coverageSegments(lines, [mark('1', { endLineId: 'b', startOffset: 99, endOffset: 99 })]);
    expect([...segments.keys()]).toEqual(['b']);
  });

  it('cycles through the shots sharing a passage', () => {
    const marks = [mark('1', {}), mark('2', {})];
    expect(nextCoveringMark(marks, null)?.id).toBe('2');
    expect(nextCoveringMark(marks, 'shot-2')?.id).toBe('1');
    expect(nextCoveringMark(marks, 'shot-1')?.id).toBe('2');
  });

  it.each([
    ['Then Jenna opens the door', 'opens'],
    ['Jenna opens the door.', 'opens'],
    ['Jenna slowly opens the door', 'opens'],
    ['Jenna opens wide the door', 'opens'],
    ['Jen opens the door', 'opens'],
    ['Jenna reopens the door', 'opens'],
  ])('keeps the offsets on the same words: %s', (text, words) => {
    const before = byId([line('a', 'Jenna opens the door')]);
    const next = rebaseMarkOffsets(mark('1', { startOffset: 6, endOffset: 11 }), before, byId([line('a', text)]));
    expect(text.slice(next.startOffset, next.endOffset)).toBe(words);
  });

  it('grows with typing inside the passage and leaves untouched marks identical', () => {
    const before = byId([line('a', 'Jenna opens the door')]);
    const next = rebaseMarkOffsets(mark('1', { startOffset: 6, endOffset: 11 }), before, byId([line('a', 'Jenna opXens the door')]));
    expect([next.startOffset, next.endOffset]).toEqual([6, 12]);
    const whole = mark('2', {});
    expect(rebaseMarkOffsets(whole, before, byId([line('a', 'changed')]))).toBe(whole);
  });

  it('names the four views', () => {
    expect([coverageViewOf(true, true), coverageViewOf(true, false), coverageViewOf(false, true), coverageViewOf(false, false)])
      .toEqual(['both', 'highlights', 'lines', 'none']);
  });
});

describe('scene index', () => {
  const lines = [
    line('s1', 'INT. LOFT - NIGHT', { type: 'scene', sceneNumber: '1' }),
    line('a', 'Action'),
    line('s2', 'EXT. STREET - DAY', { type: 'scene', sceneNumber: '12' }),
    line('b', 'More'),
    line('s3', 'INT. CAR - DAY', { type: 'scene', sceneNumber: '2', omitted: true }),
  ];
  const scenes = buildSceneIndex(lines, [mark('1', { startLineId: 'a', endLineId: 'b' })], new Map([['s2', '4']]));

  it('counts a shot in every scene it covers', () => {
    expect(scenes.map((s) => [s.number, s.shotCount, s.page, s.colorKey, s.omitted])).toEqual([
      ['1', 1, '1', 'int_night', false], ['12', 1, '4', 'ext_day', false], ['2', 0, '1', 'int_day', true],
    ]);
  });

  it('filters by words, page and number, exact number first', () => {
    expect(filterScenes(scenes, 'ext day').map((s) => s.id)).toEqual(['s2']);
    expect(filterScenes(scenes, 'p4').map((s) => s.id)).toEqual(['s2']);
    expect(filterScenes(scenes, '2').map((s) => s.id)).toEqual(['s3', 's2']);
  });
});
