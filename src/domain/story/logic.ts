import { createId } from '../ids';
import type { StoryAct, StoryBeat, StoryBoard, StoryCanvas } from './types';

export const BEAT_WIDTH = 208;
export const BEAT_HEIGHT = 96;
const COLUMN_GAP = 72;
const ROW_GAP = 28;
const ACT_PADDING = 24;
const ACT_HEADER = 40;
const ACT_GAP = 32;
export const COLLAPSED_WIDTH = 240;
export const COLLAPSED_HEIGHT = 80;
export const MAIN_CANVAS_TITLE = 'Main';

export interface Box { x: number; y: number; width: number; height: number }

type Placed = Pick<StoryBeat, 'x' | 'y' | 'canvasId' | 'collapsedInto'>;

const sameCanvas = (a: { canvasId?: string }, b: { canvasId?: string }): boolean => (a.canvasId ?? '') === (b.canvasId ?? '');

const beatBox = (beat: { x: number; y: number }): Box => ({ x: beat.x, y: beat.y, width: BEAT_WIDTH, height: BEAT_HEIGHT });

/** What an act occupies on screen: its frame, or the compact box when collapsed. */
export const actBox = (act: StoryAct): Box => (act.collapsed
  ? { x: act.x, y: act.y, width: COLLAPSED_WIDTH, height: COLLAPSED_HEIGHT }
  : { x: act.x, y: act.y, width: act.width, height: act.height });

export const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const holds = (box: Box, x: number, y: number): boolean => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;

/** An optional field that is unset is left out rather than stored as undefined. */
function onto<T extends { canvasId?: string }>(item: T, canvasId: string | undefined): T {
  const next = { ...item };
  if (canvasId) next.canvasId = canvasId;
  else delete next.canvasId;
  return next;
}

function unhidden(beat: StoryBeat): StoryBeat {
  const next = { ...beat };
  delete next.collapsedInto;
  return next;
}

export const emptyStoryBoard = (): StoryBoard => ({ acts: [], beats: [], links: [] });

/** Beats that lead nowhere and are not marked as the end of their thread. */
export function openThreads(board: StoryBoard): StoryBeat[] {
  const withConsequence = new Set(board.links.map((link) => link.from));
  return board.beats.filter((beat) => !beat.endsThread && !withConsequence.has(beat.id));
}

/**
 * The act a beat belongs to: the collapsed act hiding it, or else the open
 * frame on its canvas that holds the middle of the beat.
 */
export function actOfBeat(board: StoryBoard, beat: Placed): StoryAct | undefined {
  if (beat.collapsedInto) return board.acts.find((act) => act.id === beat.collapsedInto);
  const x = beat.x + BEAT_WIDTH / 2;
  const y = beat.y + BEAT_HEIGHT / 2;
  return board.acts.find((act) => !act.collapsed && sameCanvas(act, beat) && holds(act, x, y));
}

/** The act box, open or collapsed, under the middle of a beat: where a drag would drop it. */
export function dropActAt(board: StoryBoard, beat: Pick<StoryBeat, 'x' | 'y' | 'canvasId'>): StoryAct | undefined {
  const x = beat.x + BEAT_WIDTH / 2;
  const y = beat.y + BEAT_HEIGHT / 2;
  const here = board.acts.filter((act) => sameCanvas(act, beat));
  // Collapsed boxes are drawn above open frames.
  return here.find((act) => act.collapsed && holds(actBox(act), x, y)) ?? here.find((act) => !act.collapsed && holds(act, x, y));
}

export const beatsInAct = (board: StoryBoard, actId: string): StoryBeat[] =>
  board.beats.filter((beat) => actOfBeat(board, beat)?.id === actId);

/** A cause cannot (even indirectly) be its own effect, and a link is made once. */
export function canLink(board: StoryBoard, from: string, to: string): boolean {
  if (from === to || board.links.some((link) => link.from === from && link.to === to)) return false;
  const seen = new Set<string>();
  const queue = [to];
  while (queue.length) {
    const current = queue.pop()!;
    if (current === from) return false;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const link of board.links) if (link.from === current) queue.push(link.to);
  }
  return true;
}

export function linkBeats(board: StoryBoard, from: string, to: string): StoryBoard {
  const ids = new Set(board.beats.map((beat) => beat.id));
  if (!ids.has(from) || !ids.has(to) || !canLink(board, from, to)) return board;
  return { ...board, links: [...board.links, { id: createId('storylink'), from, to }] };
}

export function removeBeat(board: StoryBoard, beatId: string): StoryBoard {
  return {
    ...board,
    beats: board.beats.filter((beat) => beat.id !== beatId),
    links: board.links.filter((link) => link.from !== beatId && link.to !== beatId),
  };
}

/** Moving an act carries the beats inside it. */
export function moveAct(board: StoryBoard, actId: string, dx: number, dy: number): StoryBoard {
  const act = board.acts.find((candidate) => candidate.id === actId);
  if (!act) return board;
  return {
    ...board,
    acts: board.acts.map((item) => (item.id === actId ? { ...item, x: item.x + dx, y: item.y + dy } : item)),
    beats: board.beats.map((beat) => (actOfBeat(board, beat)?.id === actId ? { ...beat, x: beat.x + dx, y: beat.y + dy } : beat)),
  };
}

/** Pull a new beat fully inside the act its middle falls in, so it never straddles an edge. */
export function snapIntoAct(board: StoryBoard, at: { x: number; y: number; canvasId?: string }): { x: number; y: number } {
  const act = actOfBeat(board, at);
  if (!act) return at;
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));
  return {
    x: clamp(at.x, act.x + ACT_PADDING, act.x + act.width - BEAT_WIDTH - ACT_PADDING),
    y: clamp(at.y, act.y + ACT_HEADER, act.y + act.height - BEAT_HEIGHT - ACT_PADDING),
  };
}

/**
 * Widen (and if needed deepen) an act so a beat placed at `at` still belongs to
 * it. Later acts, and the beats in them, shift right to stay clear.
 */
export function makeRoomInAct(board: StoryBoard, actId: string, at: { x: number; y: number }): StoryBoard {
  const act = board.acts.find((candidate) => candidate.id === actId);
  if (!act) return board;
  const extra = Math.max(0, at.x + BEAT_WIDTH + ACT_PADDING - (act.x + act.width));
  const height = Math.max(act.height, at.y + BEAT_HEIGHT + ACT_PADDING - act.y);
  const later = new Set(board.acts.filter((item) => sameCanvas(item, act) && item.x > act.x).map((item) => item.id));
  return {
    ...board,
    acts: board.acts.map((item) => {
      if (item.id === actId) return { ...item, width: item.width + extra, height };
      return later.has(item.id) ? { ...item, x: item.x + extra } : item;
    }),
    beats: board.beats.map((beat) => (later.has(actOfBeat(board, beat)?.id ?? '') ? { ...beat, x: beat.x + extra } : beat)),
  };
}

/**
 * Lay one canvas out left to right: acts side by side in their current order,
 * and inside each one every effect to the right of its causes. Beats outside
 * any act go in a last, unframed group. Collapsed acts stay collapsed.
 */
export function tidyBoard(board: StoryBoard, canvasId?: string): StoryBoard {
  const here = onCanvas(board, canvasId);
  const acts = [...here.acts].sort((a, b) => a.x - b.x);
  const groups = [...acts.map((act) => act.id), undefined];
  const membership = new Map(here.beats.map((beat) => [beat.id, actOfBeat(here, beat)?.id]));
  const placed = new Map<string, { x: number; y: number }>();
  const frames = new Map<string, StoryAct>();
  let left = 0;

  for (const actId of groups) {
    const members = here.beats.filter((beat) => membership.get(beat.id) === actId);
    const inGroup = new Set(members.map((beat) => beat.id));
    const links = here.links.filter((link) => inGroup.has(link.from) && inGroup.has(link.to));
    // Longest chain of causes behind each beat; the pass count bounds bad data with cycles.
    const depth = new Map(members.map((beat) => [beat.id, 0]));
    for (let pass = 0; pass < members.length; pass += 1) {
      for (const link of links) {
        depth.set(link.to, Math.min(members.length - 1, Math.max(depth.get(link.to)!, depth.get(link.from)! + 1)));
      }
    }
    const rows: number[] = [];
    for (const beat of [...members].sort((a, b) => a.y - b.y)) {
      const column = depth.get(beat.id)!;
      const row = rows[column] ?? 0;
      rows[column] = row + 1;
      placed.set(beat.id, {
        x: left + ACT_PADDING + column * (BEAT_WIDTH + COLUMN_GAP),
        y: ACT_HEADER + ACT_PADDING + row * (BEAT_HEIGHT + ROW_GAP),
      });
    }
    const columns = Math.max(1, rows.length);
    const width = ACT_PADDING * 2 + columns * BEAT_WIDTH + (columns - 1) * COLUMN_GAP;
    const height = ACT_HEADER + ACT_PADDING * 2 + Math.max(3, ...rows.filter(Boolean)) * (BEAT_HEIGHT + ROW_GAP);
    const act = acts.find((candidate) => candidate.id === actId);
    if (act) frames.set(act.id, { ...act, x: left, y: 0, width, height });
    left += (act?.collapsed ? COLLAPSED_WIDTH : width) + COLUMN_GAP;
  }

  const tallest = Math.max(0, ...[...frames.values()].map((act) => act.height));
  return {
    ...board,
    acts: board.acts.map((act) => (frames.has(act.id) ? { ...frames.get(act.id)!, height: tallest } : act)),
    beats: board.beats.map((beat) => ({ ...beat, ...placed.get(beat.id) })),
  };
}

/** A new act to the right of everything on the canvas, so it captures no beat by surprise. */
export function addAct(board: StoryBoard, title?: string, canvasId?: string): StoryBoard {
  const here = onCanvas(board, canvasId);
  const right = [...here.acts.map(actBox), ...here.beats.filter((beat) => !beat.collapsedInto).map(beatBox)]
    .reduce((max, box) => Math.max(max, box.x + box.width + ACT_GAP), 0);
  const act = onto<StoryAct>({ id: createId('storyact'), title: title ?? `Act ${here.acts.length + 1}`, x: right, y: 0, width: 520, height: 520 }, canvasId);
  return { ...board, acts: [...board.acts, act] };
}

/** Deleting an act leaves its beats on the board, visible. */
export function removeAct(board: StoryBoard, actId: string): StoryBoard {
  return {
    ...board,
    acts: board.acts.filter((act) => act.id !== actId),
    beats: board.beats.map((beat) => (beat.collapsedInto === actId ? unhidden(beat) : beat)),
  };
}

export function collapseAct(board: StoryBoard, actId: string): StoryBoard {
  const act = board.acts.find((candidate) => candidate.id === actId);
  if (!act || act.collapsed) return board;
  const members = new Set(beatsInAct(board, actId).map((beat) => beat.id));
  return {
    ...board,
    acts: board.acts.map((item) => (item.id === actId ? { ...item, collapsed: true } : item)),
    beats: board.beats.map((beat) => (members.has(beat.id) ? { ...beat, collapsedInto: actId } : beat)),
  };
}

/**
 * Open a collapsed act. Whatever has moved into the space it needs gets out of
 * the way (later acts to the right, loose beats below), so membership never
 * changes by expanding.
 */
export function expandAct(board: StoryBoard, actId: string): StoryBoard {
  const target = board.acts.find((candidate) => candidate.id === actId);
  if (!target?.collapsed) return board;
  const opened: StoryAct = { ...target };
  delete opened.collapsed;
  const membership = new Map(board.beats.map((beat) => [beat.id, actOfBeat(board, beat)?.id]));
  const shift = new Map<string, number>();
  const frames: Box[] = [actBox(opened)];
  const later = board.acts.filter((act) => act.id !== actId && sameCanvas(act, opened) && act.x >= opened.x).sort((a, b) => a.x - b.x);
  for (const act of later) {
    let box = actBox(act);
    for (let hit = frames.find((frame) => overlaps(frame, box)); hit; hit = frames.find((frame) => overlaps(frame, box))) {
      box = { ...box, x: hit.x + hit.width + ACT_GAP };
    }
    if (box.x !== act.x) {
      shift.set(act.id, box.x - act.x);
      frames.push(box);
    }
  }
  const acts = board.acts.map((act) => {
    if (act.id === actId) return opened;
    return shift.has(act.id) ? { ...act, x: act.x + shift.get(act.id)! } : act;
  });
  const beats = board.beats.map((beat) => {
    if (beat.collapsedInto === actId) return unhidden(beat);
    const dx = shift.get(membership.get(beat.id) ?? '');
    return dx ? { ...beat, x: beat.x + dx } : beat;
  });
  const covered = new Set(beats
    .filter((beat) => !membership.get(beat.id) && sameCanvas(beat, opened) && frames.some((frame) => overlaps(frame, beatBox(beat))))
    .map((beat) => beat.id));
  if (!covered.size) return { ...board, acts, beats };
  const bottom = Math.max(...frames.map((frame) => frame.y + frame.height));
  const dy = bottom + ACT_PADDING - Math.min(...beats.filter((beat) => covered.has(beat.id)).map((beat) => beat.y));
  return { ...board, acts, beats: beats.map((beat) => (covered.has(beat.id) ? { ...beat, y: beat.y + dy } : beat)) };
}

export const collapseAll = (board: StoryBoard, canvasId?: string): StoryBoard =>
  onCanvas(board, canvasId).acts.reduce((next, act) => collapseAct(next, act.id), board);

export const expandAll = (board: StoryBoard, canvasId?: string): StoryBoard =>
  [...onCanvas(board, canvasId).acts].sort((a, b) => a.x - b.x).reduce((next, act) => expandAct(next, act.id), board);

/** Put a beat into a collapsed act, below what is already in it. */
export function addToCollapsedAct(board: StoryBoard, beatId: string, actId: string): StoryBoard {
  const act = board.acts.find((candidate) => candidate.id === actId);
  if (!act?.collapsed || !board.beats.some((beat) => beat.id === beatId)) return board;
  const y = Math.max(act.y + ACT_HEADER, ...board.beats
    .filter((beat) => beat.collapsedInto === actId && beat.id !== beatId)
    .map((beat) => beat.y + BEAT_HEIGHT + ROW_GAP));
  return {
    ...board,
    acts: board.acts.map((item) => (item.id === actId
      ? { ...item, height: Math.max(item.height, y + BEAT_HEIGHT + ACT_PADDING - item.y) }
      : item)),
    beats: board.beats.map((beat) => (beat.id === beatId ? { ...beat, x: act.x + ACT_PADDING, y, collapsedInto: actId } : beat)),
  };
}

/**
 * Settle beats where a drag left them: onto a collapsed box puts them in that
 * act; a single beat over an open frame is pulled fully inside it. Anywhere
 * else they stay as dropped, outside the acts.
 */
export function dropBeats(board: StoryBoard, beatIds: string[]): StoryBoard {
  return beatIds.reduce((next, id) => {
    const beat = next.beats.find((candidate) => candidate.id === id);
    if (!beat) return next;
    const act = dropActAt(next, beat);
    if (act?.collapsed) return addToCollapsedAct(next, id, act.id);
    if (!act || beatIds.length > 1) return next;
    const spot = snapIntoAct(next, beat);
    return { ...next, beats: next.beats.map((item) => (item.id === id ? { ...item, ...spot } : item)) };
  }, board);
}

export const canvasList = (board: StoryBoard): Array<{ id: string | undefined; title: string }> =>
  [{ id: undefined, title: board.mainTitle || MAIN_CANVAS_TITLE }, ...(board.canvases ?? [])];

/** One canvas of the board: its acts, its beats and the links that stay on it. */
export function onCanvas(board: StoryBoard, canvasId?: string): StoryBoard {
  const target = { canvasId };
  const beats = board.beats.filter((beat) => sameCanvas(beat, target));
  const ids = new Set(beats.map((beat) => beat.id));
  return {
    ...board,
    acts: board.acts.filter((act) => sameCanvas(act, target)),
    beats,
    links: board.links.filter((link) => ids.has(link.from) && ids.has(link.to)),
  };
}

export function addCanvas(board: StoryBoard, title = `Canvas ${(board.canvases?.length ?? 0) + 2}`): { board: StoryBoard; canvas: StoryCanvas } {
  const canvas = { id: createId('storycanvas'), title };
  return { board: { ...board, canvases: [...(board.canvases ?? []), canvas] }, canvas };
}

export function renameCanvas(board: StoryBoard, canvasId: string | undefined, title: string): StoryBoard {
  if (!canvasId) return { ...board, mainTitle: title };
  return { ...board, canvases: board.canvases?.map((canvas) => (canvas.id === canvasId ? { ...canvas, title } : canvas)) };
}

/**
 * Move beats, and acts with their beats, to another canvas. They keep their
 * arrangement; if that would cover what is there, they land below it.
 */
export function moveToCanvas(board: StoryBoard, beatIds: string[], actIds: string[], canvasId?: string): StoryBoard {
  const target = { canvasId };
  const acts = board.acts.filter((act) => actIds.includes(act.id) && !sameCanvas(act, target));
  const movingActs = new Set(acts.map((act) => act.id));
  const beats = board.beats.filter((beat) => !sameCanvas(beat, target)
    && (beatIds.includes(beat.id) || movingActs.has(actOfBeat(board, beat)?.id ?? '')));
  const movingBeats = new Set(beats.map((beat) => beat.id));
  if (!movingActs.size && !movingBeats.size) return board;

  const boxesOf = (source: StoryBoard) => [...source.acts.map(actBox), ...source.beats.filter((beat) => !beat.collapsedInto).map(beatBox)];
  const moving = [...acts.map(actBox), ...beats.filter((beat) => !beat.collapsedInto || !movingActs.has(beat.collapsedInto)).map(beatBox)];
  const there = boxesOf(onCanvas(board, canvasId));
  let dx = 0;
  let dy = 0;
  if (moving.some((box) => there.some((other) => overlaps(box, other)))) {
    dx = Math.min(...there.map((box) => box.x)) - Math.min(...moving.map((box) => box.x));
    dy = Math.max(...there.map((box) => box.y + box.height)) + COLUMN_GAP - Math.min(...moving.map((box) => box.y));
  }
  return {
    ...board,
    acts: board.acts.map((act) => (movingActs.has(act.id) ? onto({ ...act, x: act.x + dx, y: act.y + dy }, canvasId) : act)),
    beats: board.beats.map((beat) => {
      if (!movingBeats.has(beat.id)) return beat;
      const moved = onto({ ...beat, x: beat.x + dx, y: beat.y + dy }, canvasId);
      return beat.collapsedInto && !movingActs.has(beat.collapsedInto) ? unhidden(moved) : moved;
    }),
  };
}

/** Delete a canvas; what was on it moves to the main one. */
export function removeCanvas(board: StoryBoard, canvasId: string): StoryBoard {
  const here = onCanvas(board, canvasId);
  const moved = moveToCanvas(board, here.beats.map((beat) => beat.id), here.acts.map((act) => act.id));
  return { ...moved, canvases: moved.canvases?.filter((canvas) => canvas.id !== canvasId) };
}
