import { describe, expect, it } from 'vitest';
import type { Project } from '../../../types';
import {
  createExampleConnectionDiagram,
  validateConnectionDiagrams,
} from '../../connections';
import {
  addConnectionCableCommand,
  addConnectionDeviceCommand,
  addConnectionDiagramCommand,
  moveConnectionDeviceCommand,
  removeConnectionDeviceCommand,
  removeConnectionDiagramCommand,
  updateConnectionCableCommand,
  updateConnectionDeviceCommand,
} from '../connections';

const project = (): Project =>
  ({ id: 'p', title: 'T', setups: [], activeSetupId: '' }) as unknown as Project;

const withExample = () => {
  const added = addConnectionDiagramCommand(project(), { diagram: createExampleConnectionDiagram() });
  const diagram = added.project.connectionDiagrams![0];
  return { project: added.project, diagram };
};

describe('connection commands', () => {
  it('adds a blank diagram and returns its id', () => {
    const result = addConnectionDiagramCommand(project());
    expect(result.project.connectionDiagrams).toHaveLength(1);
    expect(result.meta.entityId).toBe(result.project.connectionDiagrams![0].id);
  });

  it('the bundled example passes validation without errors', () => {
    const { project: loaded } = withExample();
    const errors = validateConnectionDiagrams(loaded).filter((issue) => issue.severity === 'error');
    expect(errors).toEqual([]);
  });

  it('adds a device and returns its id', () => {
    const base = addConnectionDiagramCommand(project());
    const diagramId = base.project.connectionDiagrams![0].id;
    const result = addConnectionDeviceCommand(base.project, { diagramId, kind: 'source' });
    expect(result.project.connectionDiagrams![0].devices).toHaveLength(1);
    expect(result.meta.entityId).toBe(result.project.connectionDiagrams![0].devices[0].id);
  });

  it('removing a device cascades to its cables', () => {
    const { project: loaded, diagram } = withExample();
    const cam = diagram.devices.find((device) => device.label === 'CAM 1')!;
    const attached = diagram.cables.filter(
      (cable) => cable.from.deviceId === cam.id || cable.to.deviceId === cam.id,
    ).length;
    expect(attached).toBeGreaterThan(0);
    const result = removeConnectionDeviceCommand(loaded, { diagramId: diagram.id, deviceId: cam.id });
    const next = result.project.connectionDiagrams![0];
    expect(next.devices).toHaveLength(diagram.devices.length - 1);
    expect(next.cables).toHaveLength(diagram.cables.length - attached);
  });

  it('moves a device and rejects an unknown one', () => {
    const { project: loaded, diagram } = withExample();
    const device = diagram.devices[0];
    const moved = moveConnectionDeviceCommand(loaded, {
      diagramId: diagram.id,
      deviceId: device.id,
      x: 500,
      y: 600,
    });
    const next = moved.project.connectionDiagrams![0].devices[0];
    expect([next.x, next.y]).toEqual([500, 600]);
    expect(() =>
      moveConnectionDeviceCommand(loaded, { diagramId: diagram.id, deviceId: 'nope', x: 1, y: 1 }),
    ).toThrow();
  });

  it('rejects a cable that connects a port to itself or to a missing port', () => {
    const { project: loaded, diagram } = withExample();
    const device = diagram.devices[0];
    const endpoint = { deviceId: device.id, portId: device.ports[0].id };
    expect(() =>
      addConnectionCableCommand(loaded, { diagramId: diagram.id, from: endpoint, to: endpoint }),
    ).toThrow();
    expect(() =>
      addConnectionCableCommand(loaded, {
        diagramId: diagram.id,
        from: endpoint,
        to: { deviceId: 'x', portId: 'y' },
      }),
    ).toThrow();
  });

  it('validates cable length, profile and keeps unknown length unknown', () => {
    const { project: loaded, diagram } = withExample();
    const cable = diagram.cables[1];
    expect(() =>
      updateConnectionCableCommand(loaded, {
        diagramId: diagram.id,
        cableId: cable.id,
        updates: { lengthM: -3 },
      }),
    ).toThrow();
    expect(() =>
      updateConnectionCableCommand(loaded, {
        diagramId: diagram.id,
        cableId: cable.id,
        updates: { cableProfileId: 'does-not-exist' },
      }),
    ).toThrow();
    const cleared = updateConnectionCableCommand(loaded, {
      diagramId: diagram.id,
      cableId: cable.id,
      updates: { lengthM: undefined },
    });
    expect(cleared.project.connectionDiagrams![0].cables[1].lengthM).toBeUndefined();
  });

  it('removes a diagram', () => {
    const { project: loaded, diagram } = withExample();
    const result = removeConnectionDiagramCommand(loaded, { diagramId: diagram.id });
    expect(result.project.connectionDiagrams ?? []).toHaveLength(0);
  });
});

describe('device colour command', () => {
  it('sets, validates and resets a colour override', () => {
    const { project: loaded, diagram } = withExample();
    const device = diagram.devices[0];
    const base = { diagramId: diagram.id, deviceId: device.id };
    const set = updateConnectionDeviceCommand(loaded, { ...base, updates: { color: '#FF8800' } });
    expect(set.project.connectionDiagrams![0].devices[0].color).toBe('#ff8800');
    expect(() => updateConnectionDeviceCommand(loaded, { ...base, updates: { color: 'orange' } })).toThrow(/hex/);
    const reset = updateConnectionDeviceCommand(set.project, { ...base, updates: { color: undefined } });
    expect('color' in reset.project.connectionDiagrams![0].devices[0]).toBe(false);
  });

  it('warns about an invalid stored colour', () => {
    const { project: loaded } = withExample();
    const broken = structuredClone(loaded);
    broken.connectionDiagrams![0].devices[0].color = 'nope';
    const issues = validateConnectionDiagrams(broken);
    expect(issues.some((entry) => entry.code === 'INVALID_CONNECTION_DEVICE_COLOR' && entry.severity === 'warning')).toBe(true);
  });
});
