/**
 * Pure viewport maths for the connection diagram canvas.
 *
 * Kept out of the component so pan/zoom/fit can be unit-tested: diagrams are
 * large (a broadcast flow is ~1,600 diagram units wide) and always open on a
 * fitted overview.
 */
import type { DiagramBounds } from '../../domain/connections';
import { DIAGRAM_GRID_SIZE, snapDiagramValue } from '../../domain/connections';

export interface CanvasView {
  /** Screen-space translation of diagram origin. */
  x: number;
  y: number;
  /** Screen pixels per diagram unit. */
  k: number;
}

export const MIN_VIEW_SCALE = 0.2;
export const MAX_VIEW_SCALE = 3;
export const DEFAULT_FIT_PADDING = 28;

export const clampViewScale = (k: number): number =>
  Number.isFinite(k) ? Math.min(MAX_VIEW_SCALE, Math.max(MIN_VIEW_SCALE, k)) : 1;

/** Fit a diagram's bounding box into the viewport with uniform padding. */
export const fitDiagramView = (
  bounds: DiagramBounds | null,
  width: number,
  height: number,
  padding = DEFAULT_FIT_PADDING,
): CanvasView => {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  if (!bounds || bounds.width <= 0 || bounds.height <= 0) {
    return { x: 0, y: 0, k: 1 };
  }
  const availW = Math.max(1, safeWidth - padding * 2);
  const availH = Math.max(1, safeHeight - padding * 2);
  const k = clampViewScale(Math.min(availW / bounds.width, availH / bounds.height));
  const drawnW = bounds.width * k;
  const drawnH = bounds.height * k;
  return {
    x: (safeWidth - drawnW) / 2 - bounds.x * k,
    y: (safeHeight - drawnH) / 2 - bounds.y * k,
    k,
  };
};

/** Zoom about a screen-space point, keeping the diagram point under it fixed. */
export const zoomViewAt = (
  view: CanvasView,
  screenX: number,
  screenY: number,
  factor: number,
): CanvasView => {
  const k = clampViewScale(view.k * factor);
  if (k === view.k) return view;
  const diagramX = (screenX - view.x) / view.k;
  const diagramY = (screenY - view.y) / view.k;
  return {
    x: screenX - diagramX * k,
    y: screenY - diagramY * k,
    k,
  };
};

/** Screen point -> diagram point for the current view. */
export const screenToDiagram = (
  view: CanvasView,
  screenX: number,
  screenY: number,
): { x: number; y: number } => ({
  x: (screenX - view.x) / view.k,
  y: (screenY - view.y) / view.k,
});

/** Snap a dragged top-left corner the same way the move command persists it. */
export const snapMovePosition = (x: number, y: number): { x: number; y: number } => ({
  x: snapDiagramValue(x, DIAGRAM_GRID_SIZE),
  y: snapDiagramValue(y, DIAGRAM_GRID_SIZE),
});
