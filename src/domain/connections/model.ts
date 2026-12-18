/**
 * Pure construction and editing helpers for connection diagrams.
 *
 * Every persistent entity gets its id from the central ID service; these
 * helpers never touch React or storage. UI panels and commands build diagrams
 * through them so the shape stays consistent.
 */
import { isDeviceColor } from './catalog';
import { createId } from '../ids';
import { DEFAULT_CABLE_PROFILES, type CableProfile, type SignalType } from '../cable';
import {
  DEVICE_KIND_PRESETS,
  SIGNAL_TYPE_META,
  newPortFromPreset,
  type PortPreset,
} from './catalog';
import type {
  ConnectionDeviceKind,
  ConnectionDiagram,
  ConnectionDiagramCable,
  ConnectionDiagramDevice,
  ConnectionDiagramEndpoint,
  ConnectionDiagramPort,
  ConnectionPortDirection,
  ConnectionPortSide,
} from './types';

/** Layout grid in diagram units. */
export const DIAGRAM_GRID_SIZE = 20;
export const MIN_DEVICE_WIDTH = 120;
export const MIN_DEVICE_HEIGHT = 60;

export const snapDiagramValue = (value: number, grid = DIAGRAM_GRID_SIZE): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value / grid) * grid;
};

export const createDiagramPort = (
  preset: PortPreset | Omit<ConnectionDiagramPort, 'id'>,
): ConnectionDiagramPort => ({
  ...preset,
  id: createId('cport'),
});

const presetPorts = (presets: readonly PortPreset[]): ConnectionDiagramPort[] =>
  presets.map((preset) => newPortFromPreset(preset, createId('cport')));

export interface NewDiagramDeviceOptions {
  label?: string;
  subtitle?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** Existing device count, used to number the default label. */
  existingCount?: number;
  /** Replace the kind's preset port list with these ports. */
  ports?: ConnectionDiagramPort[];
  notes?: string;
  color?: string;
}

export const createDiagramDevice = (
  kind: ConnectionDeviceKind,
  options: NewDiagramDeviceOptions = {},
): ConnectionDiagramDevice => {
  const preset = DEVICE_KIND_PRESETS[kind] ?? DEVICE_KIND_PRESETS.other;
  const n = (options.existingCount ?? 0) + 1;
  return {
    id: createId('cdevice'),
    label: options.label?.trim() || preset.label(n),
    ...(options.subtitle?.trim() ? { subtitle: options.subtitle.trim() } : {}),
    kind,
    x: snapDiagramValue(options.x ?? 0),
    y: snapDiagramValue(options.y ?? 0),
    width: Math.max(MIN_DEVICE_WIDTH, options.width ?? preset.width),
    height: Math.max(MIN_DEVICE_HEIGHT, options.height ?? preset.height),
    ports: options.ports ? options.ports.map((p) => ({ ...p })) : presetPorts(preset.ports),
    ...(options.notes?.trim() ? { notes: options.notes.trim() } : {}),
    ...(options.color && isDeviceColor(options.color) ? { color: options.color.toLowerCase() } : {}),
  };
};

/** Build the default ports for a kind without a device wrapper (used by tests/template). */
export const createPortsForKind = (kind: ConnectionDeviceKind): ConnectionDiagramPort[] =>
  presetPorts((DEVICE_KIND_PRESETS[kind] ?? DEVICE_KIND_PRESETS.other).ports);

/** Convenience for templates: create a port from loose fields. */
export const makePort = (
  name: string,
  signalType: SignalType,
  direction: ConnectionPortDirection,
  side: ConnectionPortSide,
  connectorType: ConnectionDiagramPort['connectorType'] = SIGNAL_TYPE_META[signalType].defaultConnector,
): ConnectionDiagramPort => ({
  id: createId('cport'),
  name,
  connectorType,
  signalType,
  direction,
  side,
});

export const createConnectionDiagram = (
  name = 'Technical connections',
  description?: string,
): ConnectionDiagram => ({
  id: createId('cdiagram'),
  name,
  ...(description ? { description } : {}),
  devices: [],
  cables: [],
});

export interface NewConnectionCableInput {
  from: ConnectionDiagramEndpoint;
  to: ConnectionDiagramEndpoint;
  label?: string;
  signalType?: SignalType;
  cableProfileId?: string;
  lengthM?: number;
  notes?: string;
}

export const createConnectionCable = (input: NewConnectionCableInput): ConnectionDiagramCable => ({
  id: createId('ccable'),
  from: { ...input.from },
  to: { ...input.to },
  ...(input.label?.trim() ? { label: input.label.trim() } : {}),
  ...(input.signalType ? { signalType: input.signalType } : {}),
  ...(input.cableProfileId ? { cableProfileId: input.cableProfileId } : {}),
  ...(input.lengthM !== undefined ? { lengthM: input.lengthM } : {}),
  ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
});

/** First catalogue profile that supports a signal, or undefined. */
export const suggestedCableProfileId = (signalType: SignalType): string | undefined =>
  DEFAULT_CABLE_PROFILES.find((profile) => profile.supportedSignalTypes?.includes(signalType))?.id;

export const findCableProfile = (profileId: string | undefined): CableProfile | undefined =>
  profileId ? DEFAULT_CABLE_PROFILES.find((profile) => profile.id === profileId) : undefined;

export const findDiagramById = (
  diagrams: readonly ConnectionDiagram[] | undefined,
  diagramId: string,
): ConnectionDiagram | undefined => (diagrams ?? []).find((diagram) => diagram.id === diagramId);

export const findDevice = (
  diagram: ConnectionDiagram,
  deviceId: string,
): ConnectionDiagramDevice | undefined =>
  diagram.devices.find((device) => device.id === deviceId);

export const findPort = (
  device: ConnectionDiagramDevice | undefined,
  portId: string,
): ConnectionDiagramPort | undefined => device?.ports.find((port) => port.id === portId);

/** Ports on one side, in array order; anchors spread them evenly along that side. */
export const portsOnSide = (
  device: ConnectionDiagramDevice,
  side: ConnectionPortSide,
): ConnectionDiagramPort[] => device.ports.filter((port) => port.side === side);

export const endpointExists = (
  diagram: ConnectionDiagram,
  endpoint: ConnectionDiagramEndpoint,
): boolean => !!findPort(findDevice(diagram, endpoint.deviceId), endpoint.portId);

export const cableReferencesPort = (
  cable: ConnectionDiagramCable,
  deviceId: string,
  portId: string,
): boolean =>
  (cable.from.deviceId === deviceId && cable.from.portId === portId) ||
  (cable.to.deviceId === deviceId && cable.to.portId === portId);

export const cableReferencesDevice = (cable: ConnectionDiagramCable, deviceId: string): boolean =>
  cable.from.deviceId === deviceId || cable.to.deviceId === deviceId;

/**
 * Remove a device together with every cable attached to any of its ports.
 * A dangling cable would otherwise survive as an orphan row in the patch list.
 */
export const removeDeviceFromDiagram = (
  diagram: ConnectionDiagram,
  deviceId: string,
): { diagram: ConnectionDiagram; removedCables: number } => {
  const cables = diagram.cables.filter((cable) => !cableReferencesDevice(cable, deviceId));
  return {
    diagram: {
      ...diagram,
      devices: diagram.devices.filter((device) => device.id !== deviceId),
      cables,
    },
    removedCables: diagram.cables.length - cables.length,
  };
};

/** Remove one port and every cable that ends on it. */
export const removePortFromDiagram = (
  diagram: ConnectionDiagram,
  deviceId: string,
  portId: string,
): { diagram: ConnectionDiagram; removedCables: number } => {
  const cables = diagram.cables.filter((cable) => !cableReferencesPort(cable, deviceId, portId));
  return {
    diagram: {
      ...diagram,
      devices: diagram.devices.map((device) =>
        device.id === deviceId
          ? { ...device, ports: device.ports.filter((port) => port.id !== portId) }
          : device,
      ),
      cables,
    },
    removedCables: diagram.cables.length - cables.length,
  };
};

/**
 * Deep-copy a diagram, reissuing the diagram, device, port and cable ids and
 * remapping cable endpoints onto the copied ports. Used when duplicating a
 * project so the copy shares no ids or references with the original.
 */
export const cloneConnectionDiagramWithNewIds = (diagram: ConnectionDiagram): ConnectionDiagram => {
  const deviceIds = new Map<string, string>();
  const portIds = new Map<string, string>();
  for (const device of diagram.devices) {
    deviceIds.set(device.id, createId('cdevice'));
    for (const port of device.ports) {
      portIds.set(port.id, createId('cport'));
    }
  }
  const remapEndpoint = (endpoint: ConnectionDiagramEndpoint): ConnectionDiagramEndpoint => ({
    deviceId: deviceIds.get(endpoint.deviceId) ?? endpoint.deviceId,
    portId: portIds.get(endpoint.portId) ?? endpoint.portId,
  });
  return {
    ...diagram,
    id: createId('cdiagram'),
    devices: diagram.devices.map((device) => ({
      ...device,
      id: deviceIds.get(device.id)!,
      ports: device.ports.map((port) => ({
        ...port,
        id: portIds.get(port.id)!,
      })),
    })),
    cables: diagram.cables.map((cable) => ({
      ...cable,
      id: createId('ccable'),
      from: remapEndpoint(cable.from),
      to: remapEndpoint(cable.to),
    })),
  };
};

/** Effective signal carried by a cable: its override, else the `from` port's signal. */
export const effectiveCableSignal = (
  diagram: ConnectionDiagram,
  cable: ConnectionDiagramCable,
): SignalType => {
  if (cable.signalType) return cable.signalType;
  const fromPort = findPort(findDevice(diagram, cable.from.deviceId), cable.from.portId);
  if (fromPort) return fromPort.signalType;
  const toPort = findPort(findDevice(diagram, cable.to.deviceId), cable.to.portId);
  return toPort?.signalType ?? 'OTHER';
};

/** Devices (and the cables running between them) lifted off a diagram for pasting. */
export interface ConnectionClipboard {
  devices: ConnectionDiagramDevice[];
  cables: ConnectionDiagramCable[];
}

/** Copy the named devices plus every cable that joins two of them. */
export const copyConnectionDevices = (
  diagram: ConnectionDiagram,
  deviceIds: readonly string[],
): ConnectionClipboard | null => {
  const wanted = new Set(deviceIds);
  const devices = diagram.devices.filter((device) => wanted.has(device.id));
  if (devices.length === 0) return null;
  const kept = new Set(devices.map((device) => device.id));
  const cables = diagram.cables.filter((cable) => kept.has(cable.from.deviceId) && kept.has(cable.to.deviceId));
  return structuredClone({ devices, cables });
};

/** Paste a clipboard into a diagram with fresh ids, shifted by `offset` and snapped to the grid. */
export const pasteConnectionClipboard = (
  diagram: ConnectionDiagram,
  clipboard: ConnectionClipboard,
  offset: { x: number; y: number },
): { diagram: ConnectionDiagram; deviceIds: string[] } => {
  const deviceIds = new Map<string, string>();
  const portIds = new Map<string, string>();
  for (const device of clipboard.devices) {
    deviceIds.set(device.id, createId('cdevice'));
    for (const port of device.ports) portIds.set(port.id, createId('cport'));
  }
  const devices = clipboard.devices.map((device): ConnectionDiagramDevice => ({
    ...structuredClone(device),
    id: deviceIds.get(device.id)!,
    x: snapDiagramValue(device.x + offset.x),
    y: snapDiagramValue(device.y + offset.y),
    ports: device.ports.map((port) => ({ ...port, id: portIds.get(port.id)! })),
  }));
  const cables = clipboard.cables.flatMap((cable): ConnectionDiagramCable[] => {
    const fromDevice = deviceIds.get(cable.from.deviceId);
    const toDevice = deviceIds.get(cable.to.deviceId);
    const fromPort = portIds.get(cable.from.portId);
    const toPort = portIds.get(cable.to.portId);
    if (!fromDevice || !toDevice || !fromPort || !toPort) return [];
    return [{
      ...structuredClone(cable), id: createId('ccable'),
      from: { deviceId: fromDevice, portId: fromPort }, to: { deviceId: toDevice, portId: toPort },
    }];
  });
  return {
    diagram: { ...diagram, devices: [...diagram.devices, ...devices], cables: [...diagram.cables, ...cables] },
    deviceIds: devices.map((device) => device.id),
  };
};
