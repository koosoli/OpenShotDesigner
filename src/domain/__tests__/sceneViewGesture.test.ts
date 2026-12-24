import { describe, expect, it } from 'vitest';
import { MAX_SCENE_ZOOM, zoomSceneView } from '../plan/sceneViewGesture';

const size = { width: 800, height: 400 };
const centre = { x: 0, y: 0 };

describe('orbit view zoom gestures', () => {
  it('keeps the point under the fingers in place', () => {
    const at = { x: 200, y: -100 };
    const next = zoomSceneView({ zoom: 1, panX: 0, panY: 0 }, 2, at, at, size);
    // The content that was at `at` sits at (share - pan) from the centre, scaled by the zoom.
    expect(next.panX + (.25 - 0) * 2).toBeCloseTo(.25);
    expect(next.panY + (-.25 - 0) * 2).toBeCloseTo(-.25);
  });

  it('pans when the fingers move together, and stops at the zoom limit', () => {
    expect(zoomSceneView({ zoom: 1, panX: 0, panY: 0 }, 1, centre, { x: 80, y: 40 }, size)).toEqual({ zoom: 1, panX: .1, panY: .1 });
    expect(zoomSceneView({ zoom: 10, panX: 0, panY: 0 }, 9, centre, centre, size).zoom).toBe(MAX_SCENE_ZOOM);
  });
});
