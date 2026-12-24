import { describe, expect, it } from 'vitest';
import type { ScriptLine, ScriptMark } from '../../types';
import { shotScriptExcerpt } from '../script/shotExcerpt';

const lines = [
  { id: 'a', text: 'He looks around.' },
  { id: 'b', text: 'THOMAS' },
  { id: 'c', text: 'My father was a strong man.' },
] as ScriptLine[];
const mark = (partial: Partial<ScriptMark>) =>
  ({ shotId: 's', startLineId: 'a', endLineId: 'a', ...partial }) as ScriptMark;

describe('shotScriptExcerpt', () => {
  it('returns the covered range, trimmed to the lining offsets', () => {
    const marks = [mark({ startOffset: 3, endLineId: 'c', endOffset: 9 })];
    expect(shotScriptExcerpt({ id: 's' }, marks, lines)).toBe('looks around. THOMAS My father');
  });

  it('joins several linings and ignores other shots and missing lines', () => {
    const marks = [mark({}), mark({ startLineId: 'c', endLineId: 'c' }), mark({ shotId: 'other' }), mark({ startLineId: 'gone' })];
    expect(shotScriptExcerpt({ id: 's' }, marks, lines)).toBe('He looks around. … My father was a strong man.');
  });

  it('falls back to the linked line, and is empty when nothing is linked', () => {
    expect(shotScriptExcerpt({ id: 's', scriptLineId: 'b' }, [], lines)).toBe('THOMAS');
    expect(shotScriptExcerpt({ id: 's' }, [], lines)).toBe('');
  });
});
