/**
 * Pure model for the storyboard frame drawing editor: strokes, their undo
 * history and how they are painted. Coordinates are canvas pixels, so the same
 * strokes paint identically at any on-screen size.
 */

export type DrawTool = 'pen' | 'eraser' | 'line' | 'arrow';

export interface StrokePoint {
  x: number;
  y: number;
  /** 0–1; 0.5 is "normal", which is what mouse and touch report. */
  p: number;
}

export interface Stroke {
  tool: DrawTool;
  color: string;
  width: number;
  points: StrokePoint[];
}

export interface DrawingHistory {
  past: Stroke[][];
  present: Stroke[];
  future: Stroke[][];
}

export const emptyHistory = (present: Stroke[] = []): DrawingHistory => ({ past: [], present, future: [] });

const commit = (history: DrawingHistory, present: Stroke[]): DrawingHistory => ({
  past: [...history.past, history.present],
  present,
  future: [],
});

export const addStroke = (history: DrawingHistory, stroke: Stroke): DrawingHistory =>
  commit(history, [...history.present, stroke]);

/** Clearing is an edit like any other, so it can be undone. */
export const clearStrokes = (history: DrawingHistory): DrawingHistory =>
  history.present.length ? commit(history, []) : history;

export const undoStroke = (history: DrawingHistory): DrawingHistory =>
  history.past.length
    ? {
        past: history.past.slice(0, -1),
        present: history.past[history.past.length - 1],
        future: [history.present, ...history.future],
      }
    : history;

export const redoStroke = (history: DrawingHistory): DrawingHistory =>
  history.future.length
    ? { past: [...history.past, history.present], present: history.future[0], future: history.future.slice(1) }
    : history;

/** Only a stylus has meaningful pressure; everything else draws at the chosen width. */
export const pointPressure = (pointerType: string, pressure: number): number =>
  pointerType === 'pen' && pressure > 0 ? Math.min(1, pressure) : 0.5;

export const segmentWidth = (width: number, from: StrokePoint, to: StrokePoint): number =>
  width * (0.25 + 1.5 * ((from.p + to.p) / 2));

/** The two barbs of an arrow pointing from `from` to `to`. */
export const arrowHead = (
  from: { x: number; y: number },
  to: { x: number; y: number },
  width: number,
): [{ x: number; y: number }, { x: number; y: number }] => {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const length = Math.max(width * 4, 18);
  const barb = (offset: number) => ({
    x: to.x - length * Math.cos(angle + offset),
    y: to.y - length * Math.sin(angle + offset),
  });
  return [barb(Math.PI / 7), barb(-Math.PI / 7)];
};

/** Canvas pixel size for a frame aspect ratio, matching the stored long edge. */
export const frameCanvasSize = (ratio: number, longEdge = 1280): { width: number; height: number } =>
  ratio >= 1
    ? { width: longEdge, height: Math.round(longEdge / ratio) }
    : { width: Math.round(longEdge * ratio), height: longEdge };

/** Where an image lands in a box under CSS `object-fit` cover / contain. */
export const fitRect = (
  imageWidth: number,
  imageHeight: number,
  boxWidth: number,
  boxHeight: number,
  fit: 'cover' | 'contain',
): { x: number; y: number; width: number; height: number } => {
  const pick = fit === 'cover' ? Math.max : Math.min;
  const scale = pick(boxWidth / (imageWidth || 1), boxHeight / (imageHeight || 1));
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return { x: (boxWidth - width) / 2, y: (boxHeight - height) / 2, width, height };
};

/**
 * Paint one stroke. `fromIndex` paints only the newest segments of a freehand
 * stroke, so a long line stays responsive while it is being drawn.
 */
export const paintStroke = (ctx: CanvasRenderingContext2D, stroke: Stroke, fromIndex = 0): void => {
  const { points, tool, width, color } = stroke;
  if (!points.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  // The eraser only removes ink: it paints on the drawing layer, not the underlay.
  if (tool === 'eraser') ctx.globalCompositeOperation = 'destination-out';

  const line = (from: { x: number; y: number }, to: { x: number; y: number }, lineWidth: number) => {
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };

  if (tool === 'line' || tool === 'arrow') {
    const from = points[0];
    const to = points[points.length - 1];
    line(from, to, width);
    if (tool === 'arrow' && (from.x !== to.x || from.y !== to.y)) {
      const [left, right] = arrowHead(from, to, width);
      line(left, to, width);
      line(right, to, width);
    }
  } else if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, segmentWidth(width, points[0], points[0]) / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (let i = Math.max(1, fromIndex); i < points.length; i += 1) {
      line(points[i - 1], points[i], segmentWidth(width, points[i - 1], points[i]));
    }
  }
  ctx.restore();
};
