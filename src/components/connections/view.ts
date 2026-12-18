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

/** Diagram-space rectangle currently visible in a viewport. */
export const visibleDiagramRect = (view: CanvasView, width: number, height: number) => ({
  x: -view.x / view.k, y: -view.y / view.k, width: width / view.k, height: height / view.k,
});

export interface MinimapLayout {
  /** Diagram-space area the minimap shows: the diagram plus whatever the viewport sees. */
  world: { x: number; y: number; width: number; height: number };
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Fit `world` into a minimap of the given pixel size, centred. */
export const minimapLayout = (
  bounds: DiagramBounds | null,
  visible: { x: number; y: number; width: number; height: number },
  mapWidth: number,
  mapHeight: number,
): MinimapLayout => {
  const left = Math.min(bounds?.x ?? visible.x, visible.x);
  const top = Math.min(bounds?.y ?? visible.y, visible.y);
  const right = Math.max(bounds ? bounds.x + bounds.width : visible.x + visible.width, visible.x + visible.width);
  const bottom = Math.max(bounds ? bounds.y + bounds.height : visible.y + visible.height, visible.y + visible.height);
  const world = { x: left, y: top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
  const scale = Math.min(mapWidth / world.width, mapHeight / world.height);
  return {
    world, scale,
    offsetX: (mapWidth - world.width * scale) / 2,
    offsetY: (mapHeight - world.height * scale) / 2,
  };
};

/** Minimap pixel -> diagram point. */
export const minimapToDiagram = (layout: MinimapLayout, mx: number, my: number) => ({
  x: layout.world.x + (mx - layout.offsetX) / layout.scale,
  y: layout.world.y + (my - layout.offsetY) / layout.scale,
});

/** Pan so the diagram point sits at the middle of the viewport, zoom unchanged. */
export const viewCenteredOn = (view: CanvasView, point: { x: number; y: number }, width: number, height: number): CanvasView => ({
  ...view, x: width / 2 - point.x * view.k, y: height / 2 - point.y * view.k,
});
