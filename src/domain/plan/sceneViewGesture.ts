/** Zoom and pan gestures for the orbit views. Points are relative to the view's centre, in pixels. */
export interface SceneZoomPan { zoom: number; panX: number; panY: number }
type Point = { x: number; y: number };

export const MIN_SCENE_ZOOM = .25;
export const MAX_SCENE_ZOOM = 12;

/**
 * Zoom by `factor` keeping whatever is under `from` there, then carry it to `to`.
 * Pan is stored as a share of the view size.
 */
export function zoomSceneView(view: SceneZoomPan, factor: number, from: Point, to: Point, size: { width: number; height: number }): SceneZoomPan {
  const zoom = Math.max(MIN_SCENE_ZOOM, Math.min(MAX_SCENE_ZOOM, view.zoom * factor));
  const applied = zoom / view.zoom;
  return {
    zoom,
    panX: to.x / size.width - (from.x / size.width - view.panX) * applied,
    panY: to.y / size.height - (from.y / size.height - view.panY) * applied,
  };
}
