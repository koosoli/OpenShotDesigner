import { describe, expect, it } from 'vitest';
import { createExampleConnectionDiagram, copyConnectionDevices, pasteConnectionClipboard } from '..';

describe('connection clipboard', () => {
  it('keeps only cables between copied devices and remaps every id', () => {
    const diagram = createExampleConnectionDiagram();
    const cable = diagram.cables[0];
    const ids = [cable.from.deviceId, cable.to.deviceId];
    const clip = copyConnectionDevices(diagram, ids)!;
    expect(clip.devices).toHaveLength(2);
    expect(clip.cables.every((c) => ids.includes(c.from.deviceId) && ids.includes(c.to.deviceId))).toBe(true);
    expect(clip.cables.length).toBeGreaterThan(0);

    const { diagram: next, deviceIds } = pasteConnectionClipboard(diagram, clip, { x: 40, y: 40 });
    expect(deviceIds).toHaveLength(2);
    expect(next.devices).toHaveLength(diagram.devices.length + 2);
    expect(new Set(next.devices.map((d) => d.id)).size).toBe(next.devices.length);
    const pastedCables = next.cables.slice(diagram.cables.length);
    expect(pastedCables).toHaveLength(clip.cables.length);
    for (const c of pastedCables) {
      expect(deviceIds).toContain(c.from.deviceId);
      expect(next.devices.find((d) => d.id === c.from.deviceId)!.ports.some((p) => p.id === c.from.portId)).toBe(true);
    }
  });

  it('returns null when nothing matches', () => {
    expect(copyConnectionDevices(createExampleConnectionDiagram(), ['nope'])).toBeNull();
  });
});
