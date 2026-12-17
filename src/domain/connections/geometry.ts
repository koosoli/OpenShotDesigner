/**
 * Diagram geometry: port anchors, obstacle-aware orthogonal cable routing,
 * polyline helpers and content bounds.
 *
 * Everything here is pure and deterministic so the SVG canvas, the printable
 * view and the vector PDF share the exact same routes and labels.
 *
 * Routing model
 * -------------
 * 1. A port anchor sits on the device box edge, spread evenly between other
 *    ports on the same side.
 * 2. A short outward "stub" leaves the port perpendicular to that edge.
 * 3. A sparse orthogonal grid is built from the stub coordinates and every
 *    device box inflated by `ROUTE_CLEARANCE`. Grid nodes strictly inside an
 *    obstacle are blocked; edges through an obstacle interior are blocked.
 * 4. A* searches the grid (state = grid cell + travel axis) with a bend
 *    penalty, so routes prefer fewer corners instead of staircase zig-zags.
 * 5. Collinear points are removed. When no path exists (for example because
 *    devices were dropped on top of each other), a deterministic elbow fallback
 *    keeps the cable drawable and flags `fallback: true`.
 *
 * Route lengths are diagram units, never meters. Cable lengths shown in the
 * patch list are only ever the explicit values people typed.
 */
import type {
  ConnectionDiagram,
  ConnectionDiagramCable,
  ConnectionDiagramDevice,
  ConnectionPortSide,
} from './types';
import { findDevice, findPort } from './model';

export interface DiagramPoint {
  x: number;
  y: number;
}

export interface PortAnchor extends DiagramPoint {
  deviceId: string;
  portId: string;
  side: ConnectionPortSide;
}

export interface DiagramRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface DiagramBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const ROUTE_CLEARANCE = 8;
export const ROUTE_STUB = 22;
export const BEND_PENALTY = 28;
const LANES_PER_GAP = 4;
const LANE_SPACING = 10;
/** Extra cost for sharing a grid edge with an earlier cable, which spreads parallel runs apart. */
const SHARED_EDGE_PENALTY = 60;

const sideVector = (side: ConnectionPortSide): DiagramPoint => {
  switch (side) {
    case 'left':
      return { x: -1, y: 0 };
    case 'right':
      return { x: 1, y: 0 };
    case 'top':
      return { x: 0, y: -1 };
    case 'bottom':
      return { x: 0, y: 1 };
  }
};

/**
 * Anchor of a port on its device box. Ports on the same side are distributed
 * evenly at fractions (i + 1) / (n + 1) along that edge.
 */
export const portAnchor = (
  device: ConnectionDiagramDevice,
  portId: string,
): PortAnchor | null => {
  const port = findPort(device, portId);
  if (!port) return null;
  const siblings = device.ports.filter((candidate) => candidate.side === port.side);
  const index = siblings.findIndex((candidate) => candidate.id === portId);
  if (index < 0) return null;
  const t = (index + 1) / (siblings.length + 1);
  switch (port.side) {
    case 'left':
      return { deviceId: device.id, portId, side: port.side, x: device.x, y: device.y + device.height * t };
    case 'right':
      return { deviceId: device.id, portId, side: port.side, x: device.x + device.width, y: device.y + device.height * t };
    case 'top':
      return { deviceId: device.id, portId, side: port.side, x: device.x + device.width * t, y: device.y };
    case 'bottom':
      return { deviceId: device.id, portId, side: port.side, x: device.x + device.width * t, y: device.y + device.height };
  }
};

export const resolvePortAnchor = (
  diagram: ConnectionDiagram,
  endpoint: { deviceId: string; portId: string },
): PortAnchor | null => {
  const device = findDevice(diagram, endpoint.deviceId);
  return device ? portAnchor(device, endpoint.portId) : null;
};

export const deviceCenter = (device: ConnectionDiagramDevice): DiagramPoint => ({
  x: device.x + device.width / 2,
  y: device.y + device.height / 2,
});

export const polylineLengthUnits = (points: ReadonlyArray<DiagramPoint>): number => {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.abs(points[i].x - points[i - 1].x) + Math.abs(points[i].y - points[i - 1].y);
  }
  return total;
};

/** Euclidean polyline length; used only where arbitrary segments are possible. */
export const straightPolylineLength = (points: ReadonlyArray<DiagramPoint>): number => {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
};

/** Drop duplicate vertices and collinear middle points. */
export const simplifyOrthogonalPoints = (points: ReadonlyArray<DiagramPoint>): DiagramPoint[] => {
  const deduped: DiagramPoint[] = [];
  for (const point of points) {
    const last = deduped[deduped.length - 1];
    if (last && last.x === point.x && last.y === point.y) continue;
    deduped.push({ x: point.x, y: point.y });
  }
  if (deduped.length <= 2) return deduped;
  const out: DiagramPoint[] = [deduped[0]];
  for (let i = 1; i < deduped.length - 1; i++) {
    const prev = out[out.length - 1];
    const current = deduped[i];
    const next = deduped[i + 1];
    const sameX = prev.x === current.x && current.x === next.x;
    const sameY = prev.y === current.y && current.y === next.y;
    if (sameX || sameY) continue;
    out.push(current);
  }
  out.push(deduped[deduped.length - 1]);
  return out;
};

/** Point halfway along a polyline, with the orientation of its segment. */
export const polylineMidpoint = (points: ReadonlyArray<DiagramPoint>): (DiagramPoint & { segmentHorizontal: boolean }) | null => {
  if (points.length === 0) return null;
  if (points.length === 1) return { ...points[0], segmentHorizontal: true };
  const total = polylineLengthUnits(points);
  if (total === 0) return { ...points[0], segmentHorizontal: true };
  let remaining = total / 2;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    if (length <= 0) continue;
    if (remaining <= length || i === points.length - 1) {
      const t = Math.min(1, Math.max(0, remaining / length));
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        segmentHorizontal: Math.abs(b.x - a.x) >= Math.abs(b.y - a.y),
      };
    }
    remaining -= length;
  }
  return { ...points[points.length - 1], segmentHorizontal: true };
};

export interface OrthogonalRoute {
  cableId: string;
  /** Empty when either endpoint is missing from the diagram. */
  points: DiagramPoint[];
  /** Polyline length in diagram units (not meters). */
  lengthUnits: number;
  /** True when obstacle-free routing failed and an elbow fallback was used. */
  fallback: boolean;
  missing?: boolean;
}

const uniqueSorted = (values: number[]): number[] => {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const value of sorted) {
    if (out.length === 0 || value - out[out.length - 1] > 1e-6) out.push(value);
  }
  return out;
};

const expandedObstacles = (devices: readonly ConnectionDiagramDevice[], clearance: number): DiagramRect[] =>
  devices.map((device) => ({
    left: device.x - clearance,
    top: device.y - clearance,
    right: device.x + device.width + clearance,
    bottom: device.y + device.height + clearance,
  }));

const strictlyInside = (rect: DiagramRect, x: number, y: number): boolean =>
  x > rect.left && x < rect.right && y > rect.top && y < rect.bottom;

interface RoutingGrid {
  xs: number[];
  ys: number[];
  nx: number;
  ny: number;
  nodeBlocked: Uint8Array;
  hBlocked: Uint8Array;
  vBlocked: Uint8Array;
  hUsed: Uint8Array;
  vUsed: Uint8Array;
}

/** Extra parallel lanes inside wide gaps so neighbouring cables can run side by side. */
const densify = (values: number[]): number[] => {
  const out: number[] = [];
  for (let i = 0; i < values.length; i++) {
    out.push(values[i]);
    const next = values[i + 1];
    if (next === undefined) continue;
    const gap = next - values[i];
    const lanes = Math.min(LANES_PER_GAP, Math.floor(gap / LANE_SPACING) - 1);
    for (let lane = 1; lane <= lanes; lane++) out.push(values[i] + (gap * lane) / (lanes + 1));
  }
  return out;
};

const buildRoutingGrid = (xsInput: number[], ysInput: number[], obstacles: DiagramRect[]): RoutingGrid => {
  const xs = densify(uniqueSorted(xsInput));
  const ys = densify(uniqueSorted(ysInput));
  const nx = xs.length;
  const ny = ys.length;
  const nodeBlocked = new Uint8Array(nx * ny);
  for (let yi = 0; yi < ny; yi++) {
    for (let xi = 0; xi < nx; xi++) {
      const x = xs[xi];
      const y = ys[yi];
      if (obstacles.some((rect) => strictlyInside(rect, x, y))) nodeBlocked[yi * nx + xi] = 1;
    }
  }
  const hBlocked = new Uint8Array(ny * Math.max(0, nx - 1));
  for (let yi = 0; yi < ny; yi++) {
    const y = ys[yi];
    for (let xi = 0; xi < nx - 1; xi++) {
      const mx = (xs[xi] + xs[xi + 1]) / 2;
      if (obstacles.some((rect) => y > rect.top && y < rect.bottom && mx > rect.left && mx < rect.right)) {
        hBlocked[yi * (nx - 1) + xi] = 1;
      }
    }
  }
  const vBlocked = new Uint8Array(Math.max(0, ny - 1) * nx);
  for (let yi = 0; yi < ny - 1; yi++) {
    const my = (ys[yi] + ys[yi + 1]) / 2;
    for (let xi = 0; xi < nx; xi++) {
      const x = xs[xi];
      if (obstacles.some((rect) => x > rect.left && x < rect.right && my > rect.top && my < rect.bottom)) {
        vBlocked[yi * nx + xi] = 1;
      }
    }
  }
  return {
    xs, ys, nx, ny, nodeBlocked, hBlocked, vBlocked,
    hUsed: new Uint8Array(hBlocked.length),
    vUsed: new Uint8Array(vBlocked.length),
  };
};

/** Minimal binary heap keyed by (cost, state) for deterministic A*. */
class StateHeap {
  private costs: number[] = [];
  private states: number[] = [];

  get size(): number {
    return this.states.length;
  }

  private less(i: number, j: number): boolean {
    return this.costs[i] < this.costs[j] || (this.costs[i] === this.costs[j] && this.states[i] < this.states[j]);
  }

  private swap(i: number, j: number): void {
    const c = this.costs[i];
    this.costs[i] = this.costs[j];
    this.costs[j] = c;
    const s = this.states[i];
    this.states[i] = this.states[j];
    this.states[j] = s;
  }

  push(cost: number, state: number): void {
    this.costs.push(cost);
    this.states.push(state);
    let index = this.states.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!this.less(index, parent)) break;
      this.swap(index, parent);
      index = parent;
    }
  }

  pop(): { cost: number; state: number } | null {
    if (this.states.length === 0) return null;
    const cost = this.costs[0];
    const state = this.states[0];
    const lastCost = this.costs.pop()!;
    const lastState = this.states.pop()!;
    if (this.states.length > 0) {
      this.costs[0] = lastCost;
      this.states[0] = lastState;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < this.states.length && this.less(left, smallest)) smallest = left;
        if (right < this.states.length && this.less(right, smallest)) smallest = right;
        if (smallest === index) break;
        this.swap(index, smallest);
        index = smallest;
      }
    }
    return { cost, state };
  }
}

interface GridCell {
  xi: number;
  yi: number;
}

const cellIndex = (grid: RoutingGrid, cell: GridCell): number => cell.yi * grid.nx + cell.xi;

const astarCells = (grid: RoutingGrid, start: GridCell, goal: GridCell): DiagramPoint[] | null => {
  const { xs, ys, nx, ny, nodeBlocked, hBlocked, vBlocked, hUsed, vUsed } = grid;
  const startCell = cellIndex(grid, start);
  const goalCell = cellIndex(grid, goal);
  if (startCell === goalCell) return [{ x: xs[start.xi], y: ys[start.yi] }];

  const totalStates = nx * ny * 2;
  const dist = new Float64Array(totalStates);
  dist.fill(Infinity);
  const prev = new Int32Array(totalStates);
  prev.fill(-1);
  const closed = new Uint8Array(totalStates);
  const heap = new StateHeap();
  const heuristic = (cell: number): number => {
    const xi = cell % nx;
    const yi = (cell - xi) / nx;
    return Math.abs(xs[xi] - xs[goal.xi]) + Math.abs(ys[yi] - ys[goal.yi]);
  };

  for (const dir of [0, 1] as const) {
    const state = startCell * 2 + dir;
    dist[state] = 0;
    heap.push(heuristic(startCell), state);
  }

  let goalState = -1;
  while (heap.size > 0) {
    const top = heap.pop()!;
    const state = top.state;
    if (closed[state]) continue;
    closed[state] = 1;
    const cell = state >> 1;
    const dir = state & 1;
    if (cell === goalCell) {
      goalState = state;
      break;
    }
    const xi = cell % nx;
    const yi = (cell - xi) / nx;
    const currentG = dist[state];

    const relax = (nextCell: number, nextDir: 0 | 1, length: number, used: number): void => {
      if (nextCell !== startCell && nextCell !== goalCell && nodeBlocked[nextCell]) return;
      const nextState = nextCell * 2 + nextDir;
      if (closed[nextState]) return;
      const bend = nextDir === dir ? 0 : BEND_PENALTY;
      const candidate = currentG + length + bend + (used ? SHARED_EDGE_PENALTY : 0);
      if (candidate + 1e-9 < dist[nextState]) {
        dist[nextState] = candidate;
        prev[nextState] = state;
        heap.push(candidate + heuristic(nextCell), nextState);
      }
    };

    if (xi > 0 && !hBlocked[yi * (nx - 1) + (xi - 1)]) {
      relax(cell - 1, 0, xs[xi] - xs[xi - 1], hUsed[yi * (nx - 1) + (xi - 1)]);
    }
    if (xi < nx - 1 && !hBlocked[yi * (nx - 1) + xi]) {
      relax(cell + 1, 0, xs[xi + 1] - xs[xi], hUsed[yi * (nx - 1) + xi]);
    }
    if (yi > 0 && !vBlocked[(yi - 1) * nx + xi]) {
      relax(cell - nx, 1, ys[yi] - ys[yi - 1], vUsed[(yi - 1) * nx + xi]);
    }
    if (yi < ny - 1 && !vBlocked[yi * nx + xi]) {
      relax(cell + nx, 1, ys[yi + 1] - ys[yi], vUsed[yi * nx + xi]);
    }
  }

  if (goalState < 0) return null;
  const cells: number[] = [];
  let cursor = goalState;
  while (cursor !== -1) {
    cells.push(cursor >> 1);
    cursor = prev[cursor];
  }
  cells.reverse();
  for (let i = 1; i < cells.length; i++) {
    const a = cells[i - 1];
    const b = cells[i];
    if (a === b) continue;
    if (Math.abs(a - b) === 1) hUsed[Math.floor(a / nx) * (nx - 1) + Math.min(a, b) % nx] = 1;
    else vUsed[Math.min(a, b)] = 1;
  }
  return cells.map((cell) => {
    const xi = cell % nx;
    const yi = (cell - xi) / nx;
    return { x: xs[xi], y: ys[yi] };
  });
};

const stubPoint = (anchor: PortAnchor, distance = ROUTE_STUB): DiagramPoint => {
  const vec = sideVector(anchor.side);
  return { x: anchor.x + vec.x * distance, y: anchor.y + vec.y * distance };
};

const fallbackRoute = (
  from: PortAnchor,
  stubFrom: DiagramPoint,
  to: PortAnchor,
  stubTo: DiagramPoint,
): DiagramPoint[] => {
  const raw: DiagramPoint[] = [from, stubFrom];
  if (stubFrom.x !== stubTo.x && stubFrom.y !== stubTo.y) {
    const fromHorizontal = from.side === 'left' || from.side === 'right';
    raw.push(fromHorizontal ? { x: stubFrom.x, y: stubTo.y } : { x: stubTo.x, y: stubFrom.y });
  }
  raw.push(stubTo, to);
  return simplifyOrthogonalPoints(raw);
};

const indexOfCoordinate = (values: readonly number[], target: number): number => {
  let low = 0;
  let high = values.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const value = values[mid];
    if (Math.abs(value - target) <= 1e-6) return mid;
    if (value < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
};

/**
 * Route every cable in a diagram against the current device positions.
 * Routes are deterministic: same diagram -> same polylines.
 */
export const routeDiagramCables = (diagram: ConnectionDiagram): Map<string, OrthogonalRoute> => {
  const routes = new Map<string, OrthogonalRoute>();
  const obstacles = expandedObstacles(diagram.devices, ROUTE_CLEARANCE);
  const pending: Array<{
    cable: ConnectionDiagramCable;
    from: PortAnchor;
    to: PortAnchor;
    stubFrom: DiagramPoint;
    stubTo: DiagramPoint;
  }> = [];

  for (const cable of diagram.cables) {
    const from = resolvePortAnchor(diagram, cable.from);
    const to = resolvePortAnchor(diagram, cable.to);
    if (!from || !to) {
      routes.set(cable.id, { cableId: cable.id, points: [], lengthUnits: 0, fallback: true, missing: true });
      continue;
    }
    pending.push({ cable, from, to, stubFrom: stubPoint(from), stubTo: stubPoint(to) });
  }
  if (pending.length === 0) return routes;

  const xs: number[] = [];
  const ys: number[] = [];
  for (const rect of obstacles) {
    xs.push(rect.left, rect.right);
    ys.push(rect.top, rect.bottom);
  }
  for (const item of pending) {
    xs.push(item.stubFrom.x, item.stubTo.x);
    ys.push(item.stubFrom.y, item.stubTo.y);
  }
  const grid = buildRoutingGrid(xs, ys, obstacles);

  for (const item of pending) {
    const startXi = indexOfCoordinate(grid.xs, item.stubFrom.x);
    const startYi = indexOfCoordinate(grid.ys, item.stubFrom.y);
    const goalXi = indexOfCoordinate(grid.xs, item.stubTo.x);
    const goalYi = indexOfCoordinate(grid.ys, item.stubTo.y);
    const gridPath = startXi >= 0 && startYi >= 0 && goalXi >= 0 && goalYi >= 0
      ? astarCells(grid, { xi: startXi, yi: startYi }, { xi: goalXi, yi: goalYi })
      : null;
    if (gridPath) {
      const points = simplifyOrthogonalPoints([
        { x: item.from.x, y: item.from.y },
        ...gridPath,
        { x: item.to.x, y: item.to.y },
      ]);
      routes.set(item.cable.id, {
        cableId: item.cable.id,
        points,
        lengthUnits: polylineLengthUnits(points),
        fallback: false,
      });
    } else {
      const points = fallbackRoute(item.from, item.stubFrom, item.to, item.stubTo);
      routes.set(item.cable.id, {
        cableId: item.cable.id,
        points,
        lengthUnits: polylineLengthUnits(points),
        fallback: true,
      });
    }
  }
  return routes;
};

/** Route placed cable endpoints without a full diagram (tests, previews). */
export const routeBetweenAnchors = (
  from: PortAnchor,
  to: PortAnchor,
  devices: readonly ConnectionDiagramDevice[],
): { points: DiagramPoint[]; fallback: boolean } => {
  const obstacles = expandedObstacles(devices, ROUTE_CLEARANCE);
  const stubFrom = stubPoint(from);
  const stubTo = stubPoint(to);
  const xs = [...obstacles.flatMap((rect) => [rect.left, rect.right]), stubFrom.x, stubTo.x];
  const ys = [...obstacles.flatMap((rect) => [rect.top, rect.bottom]), stubFrom.y, stubTo.y];
  const grid = buildRoutingGrid(xs, ys, obstacles);
  const startXi = indexOfCoordinate(grid.xs, stubFrom.x);
  const startYi = indexOfCoordinate(grid.ys, stubFrom.y);
  const goalXi = indexOfCoordinate(grid.xs, stubTo.x);
  const goalYi = indexOfCoordinate(grid.ys, stubTo.y);
  const gridPath = startXi >= 0 && startYi >= 0 && goalXi >= 0 && goalYi >= 0
    ? astarCells(grid, { xi: startXi, yi: startYi }, { xi: goalXi, yi: goalYi })
    : null;
  if (gridPath) {
    return {
      points: simplifyOrthogonalPoints([from, ...gridPath, to]),
      fallback: false,
    };
  }
  return { points: fallbackRoute(from, stubFrom, to, stubTo), fallback: true };
};

/** Bounding box covering every device plus padding; null for an empty diagram. */
export const diagramBounds = (
  devices: readonly ConnectionDiagramDevice[],
  padding = 80,
): DiagramBounds | null => {
  if (devices.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const device of devices) {
    minX = Math.min(minX, device.x);
    minY = Math.min(minY, device.y);
    maxX = Math.max(maxX, device.x + device.width);
    maxY = Math.max(maxY, device.y + device.height);
  }
  return {
    x: minX - padding,
    y: minY - padding,
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2,
  };
};

/** SVG path data for an orthogonal polyline. */
export const routePathData = (points: ReadonlyArray<DiagramPoint>): string => {
  if (points.length === 0) return '';
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${roundCoord(point.x)} ${roundCoord(point.y)}`)
    .join(' ');
};

const roundCoord = (value: number): number => Math.round(value * 100) / 100;

/** Midpoint and tangent direction of the last segment, for arrowheads. */
export const lastSegmentDirection = (
  points: ReadonlyArray<DiagramPoint>,
): { x: number; y: number } | null => {
  if (points.length < 2) return null;
  const a = points[points.length - 2];
  const b = points[points.length - 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  return { x: dx / length, y: dy / length };
};
