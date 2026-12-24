import { describe, expect, it } from 'vitest';
import {
  actBox, actOfBeat, addAct, addCanvas, canLink, collapseAct, dropBeats, emptyStoryBoard, expandAct, linkBeats, makeRoomInAct, moveAct,
  moveToCanvas, onCanvas, openThreads, overlaps, removeBeat, removeCanvas, tidyBoard,
} from '../story/logic';
import type { StoryBoard } from '../story/types';
import { cloneProjectWithNewIds } from '../clone';
import type { Project } from '../../types';

const board = (): StoryBoard => ({
  acts: [],
  beats: [
    { id: 'a', title: 'Debt', x: 0, y: 0 },
    { id: 'b', title: 'Break-in', x: 0, y: 200 },
    { id: 'c', title: 'Escape', x: 0, y: 400, endsThread: true },
  ],
  links: [{ id: 'l', from: 'a', to: 'b' }],
});

describe('story board', () => {
  it('lists beats without a consequence that are not marked as endings', () => {
    expect(openThreads(board()).map((beat) => beat.id)).toEqual(['b']);
  });

  it('refuses self, duplicate and circular links', () => {
    const linked = linkBeats(board(), 'b', 'c');
    expect(linked.links).toHaveLength(2);
    expect(canLink(linked, 'a', 'a')).toBe(false);
    expect(canLink(linked, 'a', 'b')).toBe(false);
    expect(canLink(linked, 'c', 'a')).toBe(false);
  });

  it('removes the links of a removed beat', () => {
    expect(removeBeat(board(), 'b').links).toEqual([]);
  });

  it('carries beats along with their act', () => {
    const withAct = { ...board(), acts: addAct(emptyStoryBoard()).acts };
    const moved = moveAct(withAct, withAct.acts[0].id, 100, 10);
    expect(moved.beats[0]).toMatchObject({ x: 100, y: 10 });
  });

  it('widens an act for a new beat and shifts the later acts and their beats', () => {
    const start = addAct(addAct(emptyStoryBoard()));
    start.beats = [{ id: 'later', title: '', x: start.acts[1].x + 10, y: 50 }];
    const at = { x: 500, y: 50 };
    const roomy = makeRoomInAct(start, start.acts[0].id, at);
    expect(actOfBeat(roomy, at)?.id).toBe(start.acts[0].id);
    expect(actOfBeat(roomy, roomy.beats[0])?.id).toBe(start.acts[1].id);
    expect(roomy.acts[1].x).toBeGreaterThanOrEqual(roomy.acts[0].x + roomy.acts[0].width);
  });

  it('tidies effects to the right of causes without changing act membership', () => {
    const start = addAct(addAct(emptyStoryBoard()));
    start.beats = [
      { id: 'a', title: '', x: 10, y: 50 },
      { id: 'b', title: '', x: 20, y: 200 },
      { id: 'c', title: '', x: start.acts[1].x + 10, y: 50 },
    ];
    start.links = [{ id: 'l', from: 'a', to: 'b' }];
    const tidy = tidyBoard(start);
    expect(tidy.beats[1].x).toBeGreaterThan(tidy.beats[0].x);
    expect(tidy.beats.map((beat) => actOfBeat(tidy, beat)?.title)).toEqual(['Act 1', 'Act 1', 'Act 2']);
  });

  it('follows scene and character ids into a duplicated project', () => {
    const story = board();
    story.beats[0].sceneIds = ['line-1'];
    story.beats[0].characterIds = ['char-1'];
    const project = {
      id: 'p', title: 't', activeSetupId: '', setups: [],
      scriptLines: [{ id: 'line-1', lineNumber: 1, text: 'INT. ROOM - DAY' }],
      characters: [{ id: 'char-1', canonicalName: 'SAM', aliases: [] }],
      storyBoard: story,
    } as unknown as Project;
    const copy = cloneProjectWithNewIds(project);
    const [first, second] = copy.storyBoard!.beats;
    expect(first.sceneIds).toEqual([copy.scriptLines![0].id]);
    expect(first.characterIds).toEqual([copy.characters![0].id]);
    expect(copy.storyBoard!.links[0]).toMatchObject({ from: first.id, to: second.id });
    expect(first.id).not.toBe('a');
  });

  const twoActs = (): StoryBoard => {
    const start = addAct(addAct(emptyStoryBoard()));
    start.beats = [{ id: 'a', title: '', x: start.acts[0].x + 24, y: 60 }, { id: 'free', title: '', x: 0, y: 900 }];
    return start;
  };

  it('does not capture loose beats with a new act', () => {
    const start = addAct(board());
    expect(start.beats.map((beat) => actOfBeat(start, beat))).toEqual([undefined, undefined, undefined]);
  });

  it('lets a beat be dragged out of an act and into another', () => {
    const start = twoActs();
    const moveTo = (x: number, y: number) => dropBeats({ ...start, beats: start.beats.map((beat) => (beat.id === 'a' ? { ...beat, x, y } : beat)) }, ['a']);
    const out = moveTo(0, 700);
    expect(out.beats[0]).toMatchObject({ x: 0, y: 700 });
    expect(actOfBeat(out, out.beats[0])).toBeUndefined();
    const into = moveTo(start.acts[1].x - 60, 100);
    expect(actOfBeat(into, into.beats[0])?.id).toBe(start.acts[1].id);
    expect(into.beats[0].x).toBeGreaterThanOrEqual(start.acts[1].x);
  });

  it('keeps a collapsed act its own beats, and no others', () => {
    const start = twoActs();
    const [first] = start.acts;
    const closed = collapseAct(start, first.id);
    expect(closed.beats.map((beat) => beat.collapsedInto)).toEqual([first.id, undefined]);
    // A beat left in the space the frame used to fill stays loose, and makes way on expanding.
    const crowded = { ...closed, beats: closed.beats.map((beat) => (beat.id === 'free' ? { ...beat, x: 100, y: 200 } : beat)) };
    expect(actOfBeat(crowded, crowded.beats[1])).toBeUndefined();
    const open = expandAct(crowded, first.id);
    expect(open.beats.map((beat) => actOfBeat(open, beat)?.id)).toEqual([first.id, undefined]);
    expect(moveAct(closed, first.id, 10, 0).beats[0].x).toBe(start.beats[0].x + 10);
    const dropped = dropBeats({ ...closed, beats: closed.beats.map((beat) => (beat.id === 'free' ? { ...beat, x: 10, y: 0 } : beat)) }, ['free']);
    expect(dropped.beats[1].collapsedInto).toBe(first.id);
  });

  it('pushes later acts clear when one expands', () => {
    let next = collapseAct(twoActs(), '');
    next = collapseAct(next, next.acts[0].id);
    next = moveAct(next, next.acts[1].id, -200, 0);
    next = expandAct(next, next.acts[0].id);
    expect(overlaps(actBox(next.acts[0]), actBox(next.acts[1]))).toBe(false);
  });

  it('moves acts with their beats between canvases, keeping links', () => {
    const start = twoActs();
    start.links = [{ id: 'l', from: 'a', to: 'free' }];
    const added = addCanvas(start);
    const moved = moveToCanvas(added.board, [], [start.acts[0].id], added.canvas.id);
    expect(onCanvas(moved, added.canvas.id).beats.map((beat) => beat.id)).toEqual(['a']);
    expect(onCanvas(moved, added.canvas.id).links).toEqual([]);
    expect(moved.links).toHaveLength(1);
    expect(tidyBoard(moved, added.canvas.id).beats[1]).toEqual(moved.beats[1]);
    const back = removeCanvas(moved, added.canvas.id);
    expect(back.canvases).toEqual([]);
    expect(back.beats[0]).not.toHaveProperty('canvasId');
    expect(actOfBeat(back, back.beats[0])?.id).toBe(start.acts[0].id);
  });
});
