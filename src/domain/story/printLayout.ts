/**
 * How the story board is cut into printed pages. Board units in, board units
 * out; the PDF renderer only scales and draws.
 */
import { BEAT_HEIGHT, BEAT_WIDTH } from './logic';
import type { StoryBoard } from './types';

export interface BoardRect { x: number; y: number; width: number; height: number }

/** Below this a beat title drops under about 7pt, so the board is split instead. */
export const MIN_PRINT_SCALE = 0.45;
const CUT_GAP = 8;

const beatRect = (beat: { x: number; y: number }): BoardRect =>
  ({ x: beat.x, y: beat.y, width: BEAT_WIDTH, height: BEAT_HEIGHT });

const overlaps = (a: BoardRect, b: BoardRect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Page edges along one axis, pulled back so a beat card is never cut in half. */
function cuts(min: number, max: number, view: number, spans: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const segments: Array<[number, number]> = [];
  let start = min;
  while (start < max - 0.5) {
    let end = start + view;
    if (end < max) {
      for (;;) {
        const straddling = spans.filter(([from, to]) => from < end && to > end && from - CUT_GAP > start);
        if (!straddling.length) break;
        end = Math.min(...straddling.map(([from]) => from)) - CUT_GAP;
      }
    }
    segments.push([start, end]);
    start = end;
  }
  return segments;
}

/** Scale and page windows for a board on pages with `width` x `height` points of room. */
export function layoutBoardPages(
  board: StoryBoard,
  page: { width: number; height: number },
  minScale = MIN_PRINT_SCALE,
): { scale: number; tiles: BoardRect[] } {
  const rects: BoardRect[] = [...board.acts, ...board.beats.map(beatRect)];
  if (!rects.length) return { scale: 1, tiles: [] };
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  const scale = Math.max(minScale, Math.min(1, page.width / (right - left), page.height / (bottom - top)));
  // Break between acts where one fits on a page, and never through a beat card.
  const columns = cuts(left, right, page.width / scale, [
    ...board.beats.map((beat) => [beat.x, beat.x + BEAT_WIDTH] as const),
    ...board.acts.filter((act) => act.width + CUT_GAP < page.width / scale).map((act) => [act.x, act.x + act.width] as const),
  ]);
  const rows = cuts(top, bottom, page.height / scale, board.beats.map((beat) => [beat.y, beat.y + BEAT_HEIGHT]));
  const tiles = rows.flatMap(([y0, y1]) => columns.map(([x0, x1]) => ({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 })))
    .filter((tile) => rects.some((rect) => overlaps(tile, rect)));
  return { scale, tiles };
}
