/**
 * Technical connections as commands.
 *
 * Diagrams are plain documents (devices, typed ports, cables) and the patch
 * list is derived from them, so every edit here is a small pure rewrite of
 * `project.connectionDiagrams`. The commands name what happened ("Move CAM 1",
 * "Remove MIDAS MIXER and 3 cables") so undo/redo reads like the edit, and
 * the cascade rules live here rather than in the canvas component:
 *
 * - Removing a device drops every cable attached to it.
 * - Removing a port drops every cable that ends on it.
 * - Removing a cable never touches devices or ports.
 * - Endpoints must name an existing device and port when a cable is created
 *   or re-pointed, so the patch list cannot acquire dangling rows from the UI.
 */
import type { Project } from '../../types';
import type { ConnectorType, SignalType } from '../cable';
import { createId } from '../ids';
import {
  createConnectionCable,
  createDiagramDevice,
  removeDeviceFromDiagram,
  removePortFromDiagram,
} from '../connections/model';
import { isDeviceColor } from '../connections/catalog';
import { pasteConnectionClipboard, type ConnectionClipboard } from '../connections/model';
import {
  createConnectionDiagram,
  DIAGRAM_GRID_SIZE,
  endpointExists,
  findCableProfile,
  findDevice,
  findDiagramById,
  findPort,
  MIN_DEVICE_HEIGHT,
  MIN_DEVICE_WIDTH,
  snapDiagramValue,
} from '../connections';
import type {
  ConnectionDeviceKind,
  ConnectionDiagram,
  ConnectionDiagramCable,
  ConnectionDiagramDevice,
  ConnectionDiagramEndpoint,
  ConnectionDiagramPort,
  ConnectionPortDirection,
  ConnectionPortSide,
  NewDiagramDeviceOptions,
} from '../connections';
import type { CommandResult } from './types';
import { commandTimestamp } from './types';

const diagramsOf = (project: Project): ConnectionDiagram[] => project.connectionDiagrams ?? [];

const requireId = (name: string, value: unknown): string => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${name}: id must be a non-empty string.`);
  }
  return value;
};

const requireDiagram = (project: Project, diagramId: string): { diagram: ConnectionDiagram; index: number } => {
  const diagrams = diagramsOf(project);
  const index = diagrams.findIndex((diagram) => diagram.id === diagramId);
  if (index < 0) throw new Error(`connections: unknown diagram id "${diagramId}".`);
  return { diagram: diagrams[index], index };
};

const replaceDiagram = (
  project: Project,
  index: number,
  diagram: ConnectionDiagram,
): Pick<Project, 'connectionDiagrams'> => {
  const next = [...diagramsOf(project)];
  next[index] = diagram;
  return { connectionDiagrams: next };
};

const requireDevice = (diagram: ConnectionDiagram, deviceId: string): ConnectionDiagramDevice => {
  const device = findDevice(diagram, deviceId);
  if (!device) throw new Error(`connections: unknown device id "${deviceId}" on diagram "${diagram.name}".`);
  return device;
};

const requirePort = (device: ConnectionDiagramDevice, portId: string): ConnectionDiagramPort => {
  const port = findPort(device, portId);
  if (!port) throw new Error(`connections: unknown port id "${portId}" on device "${device.label}".`);
  return port;
};

const requireCable = (diagram: ConnectionDiagram, cableId: string): ConnectionDiagramCable => {
  const cable = diagram.cables.find((candidate) => candidate.id === cableId);
  if (!cable) throw new Error(`connections: unknown cable id "${cableId}" on diagram "${diagram.name}".`);
  return cable;
};

const requireFinite = (name: string, value: unknown): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${name}: value must be a finite number.`);
  }
  return value;
};

/** Drop keys whose value is undefined so cleared optionals do not linger as `key: undefined`. */
const cleanOptionals = <T extends object>(value: T): T => {
  const out = { ...value } as Record<string, unknown>;
  for (const key of Object.keys(out)) {
    if (out[key] === undefined) delete out[key];
  }
  return out as T;
};

const labelOf = (diagram: ConnectionDiagram | undefined, diagramId: string): string =>
  diagram?.name?.trim() || `diagram ${diagramId.slice(0, 8)}`;

// --- Whole list and diagram lifecycle --------------------------------------

export interface SetConnectionDiagramsInput {
  update: (current: ConnectionDiagram[]) => ConnectionDiagram[];
  description: string;
}

/** Rewrite the diagram list against the newest committed value. */
export const setConnectionDiagramsCommand = (
  project: Project,
  input: SetConnectionDiagramsInput,
): CommandResult => {
  if (typeof input.update !== 'function') {
    throw new Error('setConnectionDiagrams: update must be a function.');
  }
  return {
    project: { ...project, connectionDiagrams: input.update(diagramsOf(project)) },
    meta: {
      type: 'setConnectionDiagrams',
      timestamp: commandTimestamp(),
      description: input.description || 'Edit technical connections',
    },
  };
};

export interface AddConnectionDiagramInput {
  /** Pre-built diagram (for example the bundled example or an import). */
  diagram?: ConnectionDiagram;
  name?: string;
  description?: string;
}

export const addConnectionDiagramCommand = (
  project: Project,
  input: AddConnectionDiagramInput = {},
): CommandResult => {
  const existing = diagramsOf(project);
  const name = input.name?.trim() || (input.diagram ? input.diagram.name : `Connections ${existing.length + 1}`);
  if (!name) throw new Error('addConnectionDiagram: name must be a non-empty string.');
  const diagram: ConnectionDiagram = input.diagram
    ? { ...input.diagram, devices: input.diagram.devices, cables: input.diagram.cables }
    : createConnectionDiagram(name, input.description?.trim() || undefined);
  if (existing.some((candidate) => candidate.id === diagram.id)) {
    throw new Error(`addConnectionDiagram: diagram id "${diagram.id}" already exists.`);
  }
  return {
    project: { ...project, connectionDiagrams: [...existing, diagram] },
    meta: {
      type: 'addConnectionDiagram',
      entityId: diagram.id,
      timestamp: commandTimestamp(),
      description: `Add connection diagram "${labelOf(diagram, diagram.id)}"`,
    },
  };
};

export interface UpdateConnectionDiagramInput {
  diagramId: string;
  updates: Partial<Pick<ConnectionDiagram, 'name' | 'description'>>;
}

export const updateConnectionDiagramCommand = (
  project: Project,
  input: UpdateConnectionDiagramInput,
): CommandResult => {
  const diagramId = requireId('updateConnectionDiagram', input.diagramId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const name = input.updates.name === undefined ? diagram.name : input.updates.name.trim();
  if (!name) throw new Error('updateConnectionDiagram: name must be a non-empty string.');
  const next: ConnectionDiagram = cleanOptionals({
    ...diagram,
    ...input.updates,
    name,
  });
  const renamed = name !== diagram.name;
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'updateConnectionDiagram',
      entityId: diagram.id,
      timestamp: commandTimestamp(),
      description: renamed
        ? `Rename connection diagram to "${name}"`
        : input.updates.description !== undefined
          ? `Edit description of "${labelOf(diagram, diagram.id)}"`
          : `Edit connection diagram "${labelOf(diagram, diagram.id)}"`,
    },
  };
};

export interface RemoveConnectionDiagramInput {
  diagramId: string;
}

export const removeConnectionDiagramCommand = (
  project: Project,
  input: RemoveConnectionDiagramInput,
): CommandResult => {
  const diagramId = requireId('removeConnectionDiagram', input.diagramId);
  const { diagram } = requireDiagram(project, diagramId);
  return {
    project: {
      ...project,
      connectionDiagrams: diagramsOf(project).filter((candidate) => candidate.id !== diagramId),
    },
    meta: {
      type: 'removeConnectionDiagram',
      entityId: diagramId,
      timestamp: commandTimestamp(),
      description: `Remove connection diagram "${labelOf(diagram, diagramId)}"`,
    },
  };
};

// --- Devices ----------------------------------------------------------------

export interface AddConnectionDeviceInput {
  diagramId: string;
  kind: ConnectionDeviceKind;
  options?: NewDiagramDeviceOptions;
}

export const addConnectionDeviceCommand = (
  project: Project,
  input: AddConnectionDeviceInput,
): CommandResult => {
  const diagramId = requireId('addConnectionDevice', input.diagramId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const device = createDiagramDevice(input.kind, {
    ...input.options,
    existingCount: input.options?.existingCount ?? diagram.devices.length,
  });
  if (diagram.devices.some((candidate) => candidate.id === device.id)) {
    throw new Error(`addConnectionDevice: duplicate device id "${device.id}".`);
  }
  const next: ConnectionDiagram = { ...diagram, devices: [...diagram.devices, device] };
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'addConnectionDevice',
      entityId: device.id,
      timestamp: commandTimestamp(),
      description: `Add ${device.label} to "${labelOf(diagram, diagram.id)}"`,
    },
  };
};

export interface PasteConnectionDevicesInput {
  diagramId: string;
  clipboard: ConnectionClipboard;
  /** Diagram units; defaults to one grid-snapped step down and right. */
  offset?: { x: number; y: number };
}

export const pasteConnectionDevicesCommand = (
  project: Project,
  input: PasteConnectionDevicesInput,
): CommandResult => {
  const diagramId = requireId('pasteConnectionDevices', input.diagramId);
  const { diagram, index } = requireDiagram(project, diagramId);
  if (!input.clipboard.devices.length) throw new Error('pasteConnectionDevices: nothing to paste.');
  const offset = input.offset ?? { x: DIAGRAM_GRID_SIZE * 2, y: DIAGRAM_GRID_SIZE * 2 };
  const pasted = pasteConnectionClipboard(diagram, input.clipboard, offset);
  const count = pasted.deviceIds.length;
  return {
    project: { ...project, ...replaceDiagram(project, index, pasted.diagram) },
    meta: {
      type: 'pasteConnectionDevices',
      entityId: pasted.deviceIds[0],
      timestamp: commandTimestamp(),
      description: `Paste ${count} device${count === 1 ? '' : 's'} into "${labelOf(diagram, diagram.id)}"`,
    },
  };
};

export interface UpdateConnectionDeviceInput {
  diagramId: string;
  deviceId: string;
  updates: Partial<Pick<ConnectionDiagramDevice, 'label' | 'subtitle' | 'kind' | 'width' | 'height' | 'notes' | 'color'>>;
}

export const updateConnectionDeviceCommand = (
  project: Project,
  input: UpdateConnectionDeviceInput,
): CommandResult => {
  const diagramId = requireId('updateConnectionDevice', input.diagramId);
  const deviceId = requireId('updateConnectionDevice', input.deviceId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const device = requireDevice(diagram, deviceId);
  const updates = { ...input.updates };
  if (updates.label !== undefined) {
    updates.label = updates.label.trim();
    if (!updates.label) throw new Error('updateConnectionDevice: label must be a non-empty string.');
  }
  if (updates.width !== undefined) {
    updates.width = Math.max(MIN_DEVICE_WIDTH, requireFinite('updateConnectionDevice width', updates.width));
  }
  if (updates.height !== undefined) {
    updates.height = Math.max(MIN_DEVICE_HEIGHT, requireFinite('updateConnectionDevice height', updates.height));
  }
  if (updates.color !== undefined && updates.color !== '') {
    if (!isDeviceColor(updates.color)) {
      throw new Error('updateConnectionDevice: color must be a #rrggbb hex value.');
    }
    updates.color = updates.color.toLowerCase();
  }
  if (updates.color === '') updates.color = undefined;
  const nextDevice = cleanOptionals({ ...device, ...updates });
  const next: ConnectionDiagram = {
    ...diagram,
    devices: diagram.devices.map((candidate) => (candidate.id === deviceId ? nextDevice : candidate)),
  };
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'updateConnectionDevice',
      entityId: deviceId,
      timestamp: commandTimestamp(),
      description:
        updates.label !== undefined && updates.label !== device.label
          ? `Rename ${device.label} to ${nextDevice.label}`
          : `Edit ${device.label}`,
    },
  };
};

export interface MoveConnectionDeviceInput {
  diagramId: string;
  deviceId: string;
  x: number;
  y: number;
}

export const moveConnectionDeviceCommand = (
  project: Project,
  input: MoveConnectionDeviceInput,
): CommandResult => {
  const diagramId = requireId('moveConnectionDevice', input.diagramId);
  const deviceId = requireId('moveConnectionDevice', input.deviceId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const device = requireDevice(diagram, deviceId);
  const x = snapDiagramValue(requireFinite('moveConnectionDevice x', input.x), DIAGRAM_GRID_SIZE);
  const y = snapDiagramValue(requireFinite('moveConnectionDevice y', input.y), DIAGRAM_GRID_SIZE);
  if (x === device.x && y === device.y) {
    // A no-op move should not create an undo step.
    return {
      project,
      meta: {
        type: 'moveConnectionDevice',
        entityId: deviceId,
        timestamp: commandTimestamp(),
        description: `Move ${device.label}`,
      },
    };
  }
  const next: ConnectionDiagram = {
    ...diagram,
    devices: diagram.devices.map((candidate) =>
      candidate.id === deviceId ? { ...candidate, x, y } : candidate,
    ),
  };
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'moveConnectionDevice',
      entityId: deviceId,
      timestamp: commandTimestamp(),
      description: `Move ${device.label}`,
    },
  };
};

export interface RemoveConnectionDeviceInput {
  diagramId: string;
  deviceId: string;
}

export const removeConnectionDeviceCommand = (
  project: Project,
  input: RemoveConnectionDeviceInput,
): CommandResult => {
  const diagramId = requireId('removeConnectionDevice', input.diagramId);
  const deviceId = requireId('removeConnectionDevice', input.deviceId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const device = requireDevice(diagram, deviceId);
  const { diagram: next, removedCables } = removeDeviceFromDiagram(diagram, deviceId);
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'removeConnectionDevice',
      entityId: deviceId,
      timestamp: commandTimestamp(),
      description:
        removedCables > 0
          ? `Remove ${device.label} and ${removedCables} cable${removedCables === 1 ? '' : 's'}`
          : `Remove ${device.label}`,
    },
    ...(removedCables > 0
      ? {
          warnings: [
            `Removed ${removedCables} cable${removedCables === 1 ? '' : 's'} attached to ${device.label}.`,
          ],
        }
      : {}),
  };
};

// --- Ports ------------------------------------------------------------------

export interface AddConnectionPortInput {
  diagramId: string;
  deviceId: string;
  name: string;
  connectorType: ConnectorType;
  signalType: SignalType;
  direction: ConnectionPortDirection;
  side: ConnectionPortSide;
}

export const addConnectionPortCommand = (
  project: Project,
  input: AddConnectionPortInput,
): CommandResult => {
  const diagramId = requireId('addConnectionPort', input.diagramId);
  const deviceId = requireId('addConnectionPort', input.deviceId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const device = requireDevice(diagram, deviceId);
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) throw new Error('addConnectionPort: name must be a non-empty string.');
  const port: ConnectionDiagramPort = {
    id: createId('cport'),
    name,
    connectorType: input.connectorType,
    signalType: input.signalType,
    direction: input.direction,
    side: input.side,
  };
  const nextDevice: ConnectionDiagramDevice = { ...device, ports: [...device.ports, port] };
  const next: ConnectionDiagram = {
    ...diagram,
    devices: diagram.devices.map((candidate) => (candidate.id === deviceId ? nextDevice : candidate)),
  };
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'addConnectionPort',
      entityId: port.id,
      timestamp: commandTimestamp(),
      description: `Add ${port.name} to ${device.label}`,
    },
  };
};

export interface UpdateConnectionPortInput {
  diagramId: string;
  deviceId: string;
  portId: string;
  updates: Partial<Pick<ConnectionDiagramPort, 'name' | 'connectorType' | 'signalType' | 'direction' | 'side'>>;
}

export const updateConnectionPortCommand = (
  project: Project,
  input: UpdateConnectionPortInput,
): CommandResult => {
  const diagramId = requireId('updateConnectionPort', input.diagramId);
  const deviceId = requireId('updateConnectionPort', input.deviceId);
  const portId = requireId('updateConnectionPort', input.portId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const device = requireDevice(diagram, deviceId);
  const port = requirePort(device, portId);
  const updates = { ...input.updates };
  if (updates.name !== undefined) {
    updates.name = updates.name.trim();
    if (!updates.name) throw new Error('updateConnectionPort: name must be a non-empty string.');
  }
  const nextPort: ConnectionDiagramPort = { ...port, ...updates, id: port.id };
  const nextDevice: ConnectionDiagramDevice = {
    ...device,
    ports: device.ports.map((candidate) => (candidate.id === portId ? nextPort : candidate)),
  };
  const next: ConnectionDiagram = {
    ...diagram,
    devices: diagram.devices.map((candidate) => (candidate.id === deviceId ? nextDevice : candidate)),
  };
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'updateConnectionPort',
      entityId: portId,
      timestamp: commandTimestamp(),
      description: `Edit ${port.name} on ${device.label}`,
    },
  };
};

export interface RemoveConnectionPortInput {
  diagramId: string;
  deviceId: string;
  portId: string;
}

export const removeConnectionPortCommand = (
  project: Project,
  input: RemoveConnectionPortInput,
): CommandResult => {
  const diagramId = requireId('removeConnectionPort', input.diagramId);
  const deviceId = requireId('removeConnectionPort', input.deviceId);
  const portId = requireId('removeConnectionPort', input.portId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const device = requireDevice(diagram, deviceId);
  const port = requirePort(device, portId);
  const { diagram: next, removedCables } = removePortFromDiagram(diagram, deviceId, portId);
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'removeConnectionPort',
      entityId: portId,
      timestamp: commandTimestamp(),
      description:
        removedCables > 0
          ? `Remove ${port.name} from ${device.label} and ${removedCables} cable${removedCables === 1 ? '' : 's'}`
          : `Remove ${port.name} from ${device.label}`,
    },
    ...(removedCables > 0
      ? {
          warnings: [
            `Removed ${removedCables} cable${removedCables === 1 ? '' : 's'} attached to ${device.label} ${port.name}.`,
          ],
        }
      : {}),
  };
};

// --- Cables -----------------------------------------------------------------

export interface AddConnectionCableInput {
  diagramId: string;
  from: ConnectionDiagramEndpoint;
  to: ConnectionDiagramEndpoint;
  label?: string;
  signalType?: SignalType;
  cableProfileId?: string;
  lengthM?: number;
  notes?: string;
}

export const addConnectionCableCommand = (
  project: Project,
  input: AddConnectionCableInput,
): CommandResult => {
  const diagramId = requireId('addConnectionCable', input.diagramId);
  const { diagram, index } = requireDiagram(project, diagramId);
  if (!endpointExists(diagram, input.from)) {
    throw new Error('addConnectionCable: the source endpoint must name an existing device port.');
  }
  if (!endpointExists(diagram, input.to)) {
    throw new Error('addConnectionCable: the destination endpoint must name an existing device port.');
  }
  if (input.from.deviceId === input.to.deviceId && input.from.portId === input.to.portId) {
    throw new Error('addConnectionCable: a cable cannot join a port to itself.');
  }
  validateCableOptions('addConnectionCable', input);
  const cable = createConnectionCable({
    from: input.from,
    to: input.to,
    ...(input.label !== undefined ? { label: input.label } : {}),
    ...(input.signalType !== undefined ? { signalType: input.signalType } : {}),
    ...(input.cableProfileId !== undefined ? { cableProfileId: input.cableProfileId } : {}),
    ...(input.lengthM !== undefined ? { lengthM: input.lengthM } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });
  const fromPort = requirePort(requireDevice(diagram, input.from.deviceId), input.from.portId);
  const toDevice = requireDevice(diagram, input.to.deviceId);
  const toPort = requirePort(toDevice, input.to.portId);
  const next: ConnectionDiagram = { ...diagram, cables: [...diagram.cables, cable] };
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'addConnectionCable',
      entityId: cable.id,
      timestamp: commandTimestamp(),
      description: `Connect ${fromPort.name} to ${toDevice.label} ${toPort.name}`,
    },
  };
};

export interface UpdateConnectionCableInput {
  diagramId: string;
  cableId: string;
  updates: Partial<
    Pick<ConnectionDiagramCable, 'label' | 'signalType' | 'cableProfileId' | 'lengthM' | 'notes' | 'from' | 'to'>
  >;
}

export const updateConnectionCableCommand = (
  project: Project,
  input: UpdateConnectionCableInput,
): CommandResult => {
  const diagramId = requireId('updateConnectionCable', input.diagramId);
  const cableId = requireId('updateConnectionCable', input.cableId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const cable = requireCable(diagram, cableId);
  const updates = { ...input.updates };
  if (updates.from !== undefined) {
    if (!endpointExists(diagram, updates.from)) {
      throw new Error('updateConnectionCable: the source endpoint must name an existing device port.');
    }
    updates.from = { ...updates.from };
  }
  if (updates.to !== undefined) {
    if (!endpointExists(diagram, updates.to)) {
      throw new Error('updateConnectionCable: the destination endpoint must name an existing device port.');
    }
    updates.to = { ...updates.to };
  }
  const nextFrom = updates.from ?? cable.from;
  const nextTo = updates.to ?? cable.to;
  if (nextFrom.deviceId === nextTo.deviceId && nextFrom.portId === nextTo.portId) {
    throw new Error('updateConnectionCable: a cable cannot join a port to itself.');
  }
  if (updates.cableProfileId === '') updates.cableProfileId = undefined;
  validateCableOptions('updateConnectionCable', updates);
  const nextCable = cleanOptionals({ ...cable, ...updates, id: cable.id });
  const next: ConnectionDiagram = {
    ...diagram,
    cables: diagram.cables.map((candidate) => (candidate.id === cableId ? nextCable : candidate)),
  };
  const label = cable.label?.trim() || 'cable';
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'updateConnectionCable',
      entityId: cableId,
      timestamp: commandTimestamp(),
      description: `Edit ${label} on "${labelOf(diagram, diagram.id)}"`,
    },
  };
};

export interface RemoveConnectionCableInput {
  diagramId: string;
  cableId: string;
}

export const removeConnectionCableCommand = (
  project: Project,
  input: RemoveConnectionCableInput,
): CommandResult => {
  const diagramId = requireId('removeConnectionCable', input.diagramId);
  const cableId = requireId('removeConnectionCable', input.cableId);
  const { diagram, index } = requireDiagram(project, diagramId);
  const cable = requireCable(diagram, cableId);
  const next: ConnectionDiagram = {
    ...diagram,
    cables: diagram.cables.filter((candidate) => candidate.id !== cableId),
  };
  return {
    project: { ...project, ...replaceDiagram(project, index, next) },
    meta: {
      type: 'removeConnectionCable',
      entityId: cableId,
      timestamp: commandTimestamp(),
      description: describeRemovedCable(cable, diagram),
    },
  };
};

const describeRemovedCable = (cable: ConnectionDiagramCable, diagram: ConnectionDiagram): string => {
  if (cable.label?.trim()) return `Remove cable ${cable.label.trim()}`;
  const fromDevice = findDevice(diagram, cable.from.deviceId);
  const toDevice = findDevice(diagram, cable.to.deviceId);
  if (fromDevice && toDevice) return `Remove cable ${fromDevice.label} to ${toDevice.label}`;
  return 'Remove cable';
};

interface CableOptionFields {
  lengthM?: number;
  cableProfileId?: string;
  label?: string;
  notes?: string;
}

const validateCableOptions = (name: string, input: CableOptionFields): void => {
  if (input.lengthM !== undefined) {
    if (typeof input.lengthM !== 'number' || !Number.isFinite(input.lengthM) || input.lengthM < 0) {
      throw new Error(`${name}: lengthM must be a non-negative finite number of meters.`);
    }
  }
  if (input.cableProfileId !== undefined && input.cableProfileId !== '') {
    if (!findCableProfile(input.cableProfileId)) {
      throw new Error(`${name}: unknown cable profile "${input.cableProfileId}".`);
    }
  }
};

/** Exposed for tests and callers that already hold a diagram. */
export const connectionDiagramExists = (project: Project, diagramId: string): boolean =>
  !!findDiagramById(project.connectionDiagrams, diagramId);
