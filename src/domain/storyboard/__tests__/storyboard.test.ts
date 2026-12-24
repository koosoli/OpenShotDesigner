import { describe, expect, it } from 'vitest';
import type { Project, SceneSetup, Shot } from '../../../types';
import {
  addStroke, arrowHead, clearStrokes, emptyHistory, fitRect, frameCanvasSize,
  pointPressure, redoStroke, undoStroke, type Stroke,
} from '../drawing';
import { buildSlides, collectLibraryImages, DEFAULT_SHOT_SECONDS } from '../slides';

const stroke: Stroke = { tool: 'pen', color: '#000', width: 4, points: [{ x: 0, y: 0, p: 0.5 }] };

describe('drawing history', () => {
  it('undoes and redoes, including a clear', () => {
    const cleared = clearStrokes(addStroke(emptyHistory(), stroke));
    expect(cleared.present).toEqual([]);
    const restored = undoStroke(cleared);
    expect(restored.present).toEqual([stroke]);
    expect(redoStroke(restored).present).toEqual([]);
  });

  it('drops the redo branch after a new stroke and ignores empty steps', () => {
    const history = addStroke(undoStroke(addStroke(emptyHistory(), stroke)), stroke);
    expect(history.future).toEqual([]);
    const empty = emptyHistory();
    expect(undoStroke(empty)).toBe(empty);
    expect(redoStroke(empty)).toBe(empty);
    expect(clearStrokes(empty)).toBe(empty);
  });
});

describe('drawing geometry', () => {
  it('uses pressure only for a stylus', () => {
    expect(pointPressure('pen', 0.9)).toBe(0.9);
    expect(pointPressure('mouse', 0.9)).toBe(0.5);
    expect(pointPressure('pen', 0)).toBe(0.5);
  });

  it('puts both arrow barbs behind the tip', () => {
    const [left, right] = arrowHead({ x: 0, y: 0 }, { x: 100, y: 0 }, 4);
    expect(left.x).toBeLessThan(100);
    expect(right.x).toBeCloseTo(left.x);
    expect(right.y).toBeCloseTo(-left.y);
  });

  it('sizes the canvas to the aspect ratio and fits underlays', () => {
    expect(frameCanvasSize(16 / 9)).toEqual({ width: 1280, height: 720 });
    expect(frameCanvasSize(9 / 16)).toEqual({ width: 720, height: 1280 });
    expect(fitRect(100, 100, 200, 100, 'contain')).toEqual({ x: 50, y: 0, width: 100, height: 100 });
    expect(fitRect(100, 100, 200, 100, 'cover')).toEqual({ x: 0, y: -50, width: 200, height: 200 });
  });
});

const shot = (id: string, extra: Partial<Shot> = {}): Shot => ({
  id, shotNumber: id, cameraId: 'cam', estDurationSeconds: 8, ...extra,
}) as Shot;

const setup = {
  id: 's1',
  name: 'Scene 1',
  storyboardOrder: ['b', 'a'],
  elements: [{ id: 'cam', type: 'camera', x: 0, y: 0, path: [{ id: 'w1', x: 1, y: 1, beat: 2 }] }],
  shots: [
    shot('a', { storyboardFrames: { start: { image: 'asset-local-1' } } }),
    shot('b', { cameraId: '', estDurationSeconds: 0, storyboardImage: 'asset-local-1' }),
  ],
} as unknown as SceneSetup;

describe('buildSlides', () => {
  it('follows board order and shares a shot duration between its frames', () => {
    const slides = buildSlides([setup]);
    expect(slides.map((slide) => `${slide.shot.id}/${slide.slot.key}`)).toEqual(['b/start', 'a/start', 'a/w1']);
    expect(slides.map((slide) => slide.seconds)).toEqual([DEFAULT_SHOT_SECONDS, 4, 4]);
  });

  it('honours omitted blank waypoints', () => {
    expect(buildSlides([setup], true).map((slide) => slide.slot.key)).toEqual(['start', 'start']);
  });
});

describe('collectLibraryImages', () => {
  it('lists each frame and mood-board image once', () => {
    const project = {
      setups: [setup],
      moodBoards: [{ title: 'Look', cards: [{ assetId: 'asset-local-2' }, { assetId: 'asset-local-1' }, {}] }],
    } as unknown as Project;
    expect(collectLibraryImages(project).map((image) => [image.ref, image.source])).toEqual([
      ['asset-local-1', 'storyboard'],
      ['asset-local-2', 'moodboard'],
    ]);
  });
});
