/**
 * Shot coverage as it is shown on the script: highlighter passages, classic
 * lining lines, both or neither. Pure — the editor, the lined page and the PDF
 * all cut their passages here.
 */
import type { ScriptLine, ScriptMark } from '../../types';

export const COVERAGE_VIEWS = ['both', 'highlights', 'lines', 'none'] as const;
export type CoverageView = (typeof COVERAGE_VIEWS)[number];

export const showsHighlights = (view: CoverageView): boolean => view === 'both' || view === 'highlights';
export const showsLines = (view: CoverageView): boolean => view === 'both' || view === 'lines';
export const coverageViewOf = (highlights: boolean, lines: boolean): CoverageView =>
  highlights ? (lines ? 'both' : 'highlights') : lines ? 'lines' : 'none';

export type CoverageMark = Pick<ScriptMark, 'startLineId' | 'endLineId' | 'startOffset' | 'endOffset'>;

/** A stretch of one line covered by the same set of shots. */
export interface CoverageSegment<M> {
  start: number;
  end: number;
  /** In script order: the lining that starts first comes first. */
  marks: M[];
}

/** The covered passages of each line, cut so that no two segments overlap. */
export function coverageSegments<M extends CoverageMark>(
  lines: readonly Pick<ScriptLine, 'id' | 'text' | 'omitted'>[],
  marks: readonly M[],
): Map<string, CoverageSegment<M>[]> {
  const indexById = new Map(lines.map((line, index) => [line.id, index]));
  const ordered = marks
    .flatMap((mark) => {
      const a = indexById.get(mark.startLineId);
      const b = indexById.get(mark.endLineId);
      return a === undefined || b === undefined ? [] : [{ mark, from: Math.min(a, b), to: Math.max(a, b) }];
    })
    .sort((a, b) => a.from - b.from || (a.mark.startOffset ?? 0) - (b.mark.startOffset ?? 0) || a.to - b.to);

  const spans = new Map<number, Array<{ start: number; end: number; mark: M }>>();
  for (const { mark, from, to } of ordered) {
    for (let index = from; index <= to; index += 1) {
      const line = lines[index];
      if (line.omitted) continue;
      const length = line.text.length;
      const start = Math.max(0, Math.min(length, index === from ? mark.startOffset ?? 0 : 0));
      const end = Math.max(0, Math.min(length, index === to ? mark.endOffset ?? length : length));
      if (end <= start) continue;
      const list = spans.get(index) ?? [];
      list.push({ start, end, mark });
      spans.set(index, list);
    }
  }

  const out = new Map<string, CoverageSegment<M>[]>();
  for (const [index, list] of spans) {
    const cuts = [...new Set(list.flatMap((span) => [span.start, span.end]))].sort((a, b) => a - b);
    const segments = cuts.slice(0, -1).flatMap((start, i) => {
      const end = cuts[i + 1];
      const covering = list.filter((span) => span.start <= start && span.end >= end).map((span) => span.mark);
      return covering.length ? [{ start, end, marks: covering }] : [];
    });
    out.set(lines[index].id, segments);
  }
  return out;
}

/**
 * Which shot a click on a passage selects: the one that starts last (the most
 * specific); clicking again walks through the others that share the words.
 */
export function nextCoveringMark<M extends { shotId: string }>(marks: readonly M[], selectedShotId: string | null): M | undefined {
  const selected = marks.findIndex((mark) => mark.shotId === selectedShotId);
  return selected === -1 ? marks[marks.length - 1] : marks[(selected + marks.length - 1) % marks.length];
}

/**
 * Keep a lining's character offsets on the same words when its first or last
 * line is edited. Text typed just outside the passage stays outside it.
 */
export function rebaseMarkOffsets<M extends ScriptMark>(
  mark: M,
  before: ReadonlyMap<string, Pick<ScriptLine, 'text'>>,
  after: ReadonlyMap<string, Pick<ScriptLine, 'text'>>,
): M {
  const rebase = (lineId: string | undefined, offset: number | undefined, edge: 'start' | 'end'): number | undefined => {
    if (lineId === undefined || offset === undefined) return offset;
    const old = before.get(lineId)?.text;
    const text = after.get(lineId)?.text;
    // A change of capitals only moves nothing.
    if (old === undefined || text === undefined || old === text || old.toUpperCase() === text.toUpperCase()) return offset;
    let head = 0;
    while (head < old.length && head < text.length && old[head] === text[head]) head += 1;
    let oldEnd = old.length;
    let newEnd = text.length;
    while (oldEnd > head && newEnd > head && old[oldEnd - 1] === text[newEnd - 1]) {
      oldEnd -= 1;
      newEnd -= 1;
    }
    const shift = newEnd - oldEnd;
    if (edge === 'start') return offset >= oldEnd ? offset + shift : offset <= head ? offset : head;
    return offset <= head ? offset : offset >= oldEnd ? offset + shift : newEnd;
  };

  const next = {
    startOffset: rebase(mark.startLineId, mark.startOffset, 'start'),
    endOffset: rebase(mark.endLineId, mark.endOffset, 'end'),
    wavyStartOffset: rebase(mark.wavyStartLineId, mark.wavyStartOffset, 'start'),
    wavyEndOffset: rebase(mark.wavyEndLineId, mark.wavyEndOffset, 'end'),
  };
  const changed = (Object.keys(next) as Array<keyof typeof next>).filter((key) => next[key] !== mark[key]);
  return changed.length ? { ...mark, ...Object.fromEntries(changed.map((key) => [key, next[key]])) } : mark;
}
