import { describe, expect, it } from 'vitest';
import {
  buildConnectionPatchRows,
  CONNECTION_DEVICE_KINDS,
  connectionPatchCsv,
  createConnectionCable,
  createConnectionDiagram,
  createDiagramDevice,
  createExampleConnectionDiagram,
  DEVICE_KIND_PRESETS,
  diagramBounds,
  makePort,
  portAnchor,
  routeDiagramCables,
  SIGNAL_TYPE_META,
  SIGNAL_TYPE_ORDER,
  simplifyOrthogonalPoints,
  type ConnectionDiagram,
  type DiagramPoint,
} from '..';

const segmentsOf = (points: DiagramPoint[]) =>
  points.slice(1).map((point, index) => ({ a: points[index], b: point }));

const crossesInterior = (
  a: DiagramPoint,
  b: DiagramPoint,
  rect: { x: number; y: number; width: number; height: number },
): boolean => {
  const left = rect.x;
  const right = rect.x + rect.width;
  const top = rect.y;
  const bottom = rect.y + rect.height;
  if (a.y === b.y) {
    return a.y > top && a.y < bottom && Math.max(a.x, b.x) > left && Math.min(a.x, b.x) < right;
  }
  return a.x > left && a.x < right && Math.max(a.y, b.y) > top && Math.min(a.y, b.y) < bottom;
};

const twoDevices = (): ConnectionDiagram => {
  const diagram = createConnectionDiagram('Test');
  const out = makePort('OUT', 'SDI', 'output', 'right');
  const input = makePort('IN', 'SDI', 'input', 'left');
  const a = createDiagramDevice('source', { label: 'A', x: 0, y: 0, ports: [out] });
  const b = createDiagramDevice('display', { label: 'B', x: 400, y: 0, ports: [input] });
  diagram.devices.push(a, b);
  diagram.cables.push(
    createConnectionCable({
      from: { deviceId: a.id, portId: out.id },
      to: { deviceId: b.id, portId: input.id },
    }),
  );
  return diagram;
};

describe('connection catalogue', () => {
  it('describes every signal type and device kind', () => {
    for (const signal of SIGNAL_TYPE_ORDER) {
      expect(SIGNAL_TYPE_META[signal].color).toMatch(/^#/);
      expect(SIGNAL_TYPE_META[signal].short.length).toBeGreaterThan(0);
    }
    for (const kind of CONNECTION_DEVICE_KINDS) {
      expect(DEVICE_KIND_PRESETS[kind].width).toBeGreaterThan(0);
    }
  });
});

describe('orthogonal routing', () => {
  it('routes the bundled example without a single fallback route', () => {
    const diagram = createExampleConnectionDiagram();
    const routes = routeDiagramCables(diagram);
    expect(routes.size).toBe(diagram.cables.length);
    for (const cable of diagram.cables) {
      const route = routes.get(cable.id)!;
      expect(route.fallback).toBe(false);
      expect(route.points.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('never runs a segment through a device other than its own endpoints', () => {
    const diagram = createExampleConnectionDiagram();
    const routes = routeDiagramCables(diagram);
    for (const cable of diagram.cables) {
      const route = routes.get(cable.id)!;
      for (const device of diagram.devices) {
        if (device.id === cable.from.deviceId || device.id === cable.to.deviceId) continue;
        for (const { a, b } of segmentsOf(route.points)) {
          expect(crossesInterior(a, b, device)).toBe(false);
        }
      }
    }
  });

  it('keeps every segment axis-aligned and is deterministic', () => {
    const diagram = createExampleConnectionDiagram();
    const first = routeDiagramCables(diagram);
    const second = routeDiagramCables(diagram);
    for (const cable of diagram.cables) {
      const route = first.get(cable.id)!;
      expect(route.points).toEqual(second.get(cable.id)!.points);
      for (const { a, b } of segmentsOf(route.points)) {
        expect(a.x === b.x || a.y === b.y).toBe(true);
      }
    }
  });

  it('starts and ends on the port anchors', () => {
    const diagram = twoDevices();
    const route = routeDiagramCables(diagram).get(diagram.cables[0].id)!;
    const from = portAnchor(diagram.devices[0], diagram.cables[0].from.portId)!;
    const to = portAnchor(diagram.devices[1], diagram.cables[0].to.portId)!;
    expect(route.points[0]).toEqual({ x: from.x, y: from.y });
    expect(route.points[route.points.length - 1]).toEqual({ x: to.x, y: to.y });
  });

  it('flags a cable with a missing endpoint instead of throwing', () => {
    const diagram = twoDevices();
    diagram.cables[0].to = { deviceId: 'gone', portId: 'gone' };
    const route = routeDiagramCables(diagram).get(diagram.cables[0].id)!;
    expect(route.missing).toBe(true);
    expect(route.points).toEqual([]);
  });

  it('separates parallel cables onto different lanes', () => {
    const diagram = createExampleConnectionDiagram();
    const routes = routeDiagramCables(diagram);
    const seen = new Map<string, number>();
    for (const route of routes.values()) {
      for (const { a, b } of segmentsOf(route.points)) {
        if (a.x !== b.x) continue;
        const key = `${a.x}:${Math.min(a.y, b.y)}:${Math.max(a.y, b.y)}`;
        seen.set(key, (seen.get(key) ?? 0) + 1);
      }
    }
    const identicalRuns = [...seen.values()].filter((count) => count > 2).length;
    expect(identicalRuns).toBe(0);
  });

  it('simplifies collinear and duplicate points', () => {
    expect(
      simplifyOrthogonalPoints([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 5, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
  });

  it('has no bounds for an empty diagram', () => {
    expect(diagramBounds([])).toBeNull();
  });
});

describe('patch list', () => {
  it('derives one row per cable and keeps unknown length unknown', () => {
    const diagram = twoDevices();
    const rows = buildConnectionPatchRows(diagram);
    expect(rows).toHaveLength(1);
    expect(rows[0].lengthM).toBeUndefined();
  });

  it('reports explicit lengths and a dangling endpoint', () => {
    const diagram = twoDevices();
    diagram.cables[0].lengthM = 12.5;
    expect(buildConnectionPatchRows(diagram)[0].lengthM).toBe(12.5);
    diagram.cables[0].to = { deviceId: 'gone', portId: 'gone' };
    expect(buildConnectionPatchRows(diagram)[0].dangling).toBe(true);
  });

  it('produces a CSV with a header and escaped fields', () => {
    const diagram = twoDevices();
    diagram.cables[0].label = 'Say "hi", ok';
    const csv = connectionPatchCsv(buildConnectionPatchRows(diagram));
    const lines = csv.split(/\r?\n/).filter(Boolean);
    expect(lines).toHaveLength(2);
    expect(csv).toContain('"Say ""hi"", ok"');
  });

  it('covers every cable of the example', () => {
    const diagram = createExampleConnectionDiagram();
    expect(buildConnectionPatchRows(diagram)).toHaveLength(diagram.cables.length);
  });
});

describe('device colours', () => {
  it('gives every device kind its own default colour', async () => {
    const { DEVICE_KIND_COLORS, CONNECTION_DEVICE_KINDS } = await import('..');
    const colors = CONNECTION_DEVICE_KINDS.map((kind) => DEVICE_KIND_COLORS[kind]);
    expect(new Set(colors).size).toBe(colors.length);
    expect(DEVICE_KIND_COLORS.source).not.toBe(DEVICE_KIND_COLORS.display);
    expect(DEVICE_KIND_COLORS.source).not.toBe(DEVICE_KIND_COLORS.speaker);
    expect(DEVICE_KIND_COLORS.display).not.toBe(DEVICE_KIND_COLORS.speaker);
  });

  it('uses a valid override and falls back to the kind colour otherwise', async () => {
    const { deviceColor, DEVICE_KIND_COLORS } = await import('..');
    expect(deviceColor({ kind: 'display', color: '#AA00BB' })).toBe('#aa00bb');
    expect(deviceColor({ kind: 'display', color: 'red' })).toBe(DEVICE_KIND_COLORS.display);
    expect(deviceColor({ kind: 'display' })).toBe(DEVICE_KIND_COLORS.display);
  });

  it('names legend entries after their kinds and flags custom colours', async () => {
    const { deviceColorLegend } = await import('..');
    const legend = deviceColorLegend([
      { kind: 'source' },
      { kind: 'display' },
      { kind: 'display', color: '#123456' },
    ]);
    expect(legend.map((entry) => entry.label).sort()).toEqual(['Custom colour', 'Display / monitor', 'Source / player'].sort());
  });
});
