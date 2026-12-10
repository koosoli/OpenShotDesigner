import type { WritingRun } from './document';

export interface WritingLine {
  runs: WritingRun[];
  width: number;
}

interface Glyph {
  character: string;
  style: WritingRun;
  width: number;
}

const whitespace = (glyph: Glyph) => glyph.character === ' ' || glyph.character === '\t';

function lineFrom(glyphs: Glyph[]): WritingLine {
  while (glyphs.length > 0 && whitespace(glyphs[glyphs.length - 1])) glyphs.pop();
  const runs: WritingRun[] = [];
  let previous: WritingRun | undefined;
  let width = 0;
  for (const glyph of glyphs) {
    if (previous === glyph.style) runs[runs.length - 1].text += glyph.character;
    else runs.push({ ...glyph.style, text: glyph.character });
    previous = glyph.style;
    width += glyph.width;
  }
  return { runs, width };
}

/** Wrap across style boundaries, retaining explicit line breaks and long words. */
export function wrapWritingRuns(
  input: readonly WritingRun[], maxWidth: number, measure: (character: string, style: WritingRun) => number,
): WritingLine[] {
  const lines: WritingLine[] = [];
  let glyphs: Glyph[] = [];
  let width = 0;
  let breakAt = -1;
  for (const run of input) {
    for (const character of run.text) {
      if (character === '\n') {
        lines.push(lineFrom(glyphs));
        glyphs = [];
        width = 0;
        breakAt = -1;
        continue;
      }

      const glyph = { character, style: run, width: measure(character, run) };
      if (glyphs.length && width + glyph.width > maxWidth) {
        const keep = whitespace(glyph) || breakAt < 0 ? glyphs.length : breakAt;
        const carry = keep === glyphs.length ? [] : glyphs.slice(keep + 1);
        lines.push(lineFrom(glyphs.slice(0, keep)));
        glyphs = carry;
        width = carry.reduce((sum, item) => sum + item.width, 0);
        breakAt = -1;
        if (whitespace(glyph)) continue;
        if (glyphs.length && width + glyph.width > maxWidth) {
          lines.push(lineFrom(glyphs));
          glyphs = [];
          width = 0;
        }
      }
      if (whitespace(glyph)) breakAt = glyphs.length;
      glyphs.push(glyph);
      width += glyph.width;
    }
  }
  lines.push(lineFrom(glyphs));
  return lines;
}

/** Find a narrower line measure for a heading without adding lines or splitting words. */
export function balanceWritingHeading(
  input: readonly WritingRun[], maxWidth: number, measure: (character: string, style: WritingRun) => number,
): WritingLine[] {
  let best = wrapWritingRuns(input, maxWidth, measure);
  if (best.length < 2 || best.length > 6) return best;
  let longestWord = 0;
  let word = 0;
  for (const run of input) {
    for (const character of run.text) {
      word = /\s/.test(character) ? 0 : word + measure(character, run);
      longestWord = Math.max(longestWord, word);
    }
  }
  let low = longestWord;
  let high = maxWidth;
  while (high - low > .5) {
    const width = (low + high) / 2;
    const wrapped = wrapWritingRuns(input, width, measure);
    if (wrapped.length === best.length) {
      best = wrapped;
      high = width;
    } else {
      low = width;
    }
  }
  return best;
}
