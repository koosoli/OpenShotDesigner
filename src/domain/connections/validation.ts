/**
 * Validation for persisted connection diagrams.
 *
 * Errors: malformed shapes, duplicate diagram/device/port/cable ids and
 * dangling endpoint references. Warnings: cable-profile compatibility
 * findings (connector mismatch, direction mismatch, unsupported signal) and
 * unknown cable profiles. Adapters are always allowed, so compatibility never
 * blocks a project from loading.
 */
import type { Project } from '../../types';
import {
  validateConnectionCompatibility,
  type ConnectorType,
  type SignalType,
} from '../cable';
import { issue, type ValidationIssue } from '../validation/types';
import {
  CONNECTOR_ORDER,
  SIGNAL_TYPE_META,
} from './catalog';
import { isDeviceColor } from './catalog';
import { findCableProfile } from './model';
import {
  CONNECTION_DEVICE_KINDS,
  CONNECTION_PORT_DIRECTIONS,
  CONNECTION_PORT_SIDES,
  type ConnectionDeviceKind,
  type ConnectionPortDirection,
  type ConnectionPortSide,
} from './types';
import type { ConnectionDiagramEndpoint, ConnectionDiagramPort } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

const CONNECTOR_SET = new Set<string>(CONNECTOR_ORDER);
const DEVICE_KIND_SET = new Set<string>(CONNECTION_DEVICE_KINDS);
const DIRECTION_SET = new Set<string>(CONNECTION_PORT_DIRECTIONS);
const SIDE_SET = new Set<string>(CONNECTION_PORT_SIDES);

const isSignalType = (value: unknown): value is SignalType =>
  typeof value === 'string' && Object.hasOwn(SIGNAL_TYPE_META, value);

interface DeviceEntry {
  ports: Set<string>;
  portDefs: Map<string, ConnectionDiagramPort>;
}

const validateDiagramDevices = (
  rawDevices: unknown[],
  diagramId: string | undefined,
  issues: ValidationIssue[],
): Map<string, DeviceEntry> => {
  const devices = new Map<string, DeviceEntry>();
  rawDevices.forEach((raw, index) => {
    if (!isRecord(raw)) {
      issues.push(issue('error', 'MALFORMED_CONNECTION_DEVICE', `Connection diagram device #${index + 1} is not an object.`, diagramId));
      return;
    }
    const deviceId = isNonEmptyString(raw.id) ? raw.id : undefined;
    if (!deviceId) {
      issues.push(issue('error', 'MALFORMED_CONNECTION_DEVICE', `Connection diagram device #${index + 1} has no id.`, diagramId));
      return;
    }
    if (devices.has(deviceId)) {
      issues.push(issue('error', 'DUPLICATE_CONNECTION_DEVICE_ID', `Duplicate connection device id "${deviceId}".`, deviceId));
    }
    if (!isNonEmptyString(raw.label)) {
      issues.push(issue('error', 'MALFORMED_CONNECTION_DEVICE', `Connection device "${deviceId}" has no label.`, deviceId));
    }
    if (typeof raw.kind !== 'string' || !DEVICE_KIND_SET.has(raw.kind)) {
      issues.push(issue('error', 'MALFORMED_CONNECTION_DEVICE', `Connection device "${deviceId}" has an unknown kind.`, deviceId));
    }
    if (raw.color !== undefined && !isDeviceColor(raw.color)) {
      issues.push(issue('warning', 'INVALID_CONNECTION_DEVICE_COLOR', `Connection device "${deviceId}" has an invalid colour; the default for its kind is used.`, deviceId));
    }
    const geometryOk =
      typeof raw.x === 'number' && Number.isFinite(raw.x) &&
      typeof raw.y === 'number' && Number.isFinite(raw.y) &&
      typeof raw.width === 'number' && Number.isFinite(raw.width) && raw.width > 0 &&
      typeof raw.height === 'number' && Number.isFinite(raw.height) && raw.height > 0;
    if (!geometryOk) {
      issues.push(issue('error', 'INVALID_CONNECTION_DEVICE_GEOMETRY', `Connection device "${deviceId}" has invalid position or size.`, deviceId));
    }
    const entry: DeviceEntry = { ports: new Set<string>(), portDefs: new Map<string, ConnectionDiagramPort>() };
    if (!Array.isArray(raw.ports)) {
      issues.push(issue('error', 'MALFORMED_CONNECTION_DEVICE', `Connection device "${deviceId}" has no port list.`, deviceId));
    } else {
      raw.ports.forEach((rawPort, portIndex) => {
        if (!isRecord(rawPort)) {
          issues.push(issue('error', 'MALFORMED_CONNECTION_PORT', `Port #${portIndex + 1} on "${deviceId}" is not an object.`, deviceId));
          return;
        }
        const portId = isNonEmptyString(rawPort.id) ? rawPort.id : undefined;
        if (!portId) {
          issues.push(issue('error', 'MALFORMED_CONNECTION_PORT', `Port #${portIndex + 1} on "${deviceId}" has no id.`, deviceId));
          return;
        }
        if (entry.ports.has(portId)) {
          issues.push(issue('error', 'DUPLICATE_CONNECTION_PORT_ID', `Duplicate port id "${portId}" on device "${deviceId}".`, portId));
        }
        entry.ports.add(portId);
        const portOk =
          isNonEmptyString(rawPort.name) &&
          typeof rawPort.connectorType === 'string' && CONNECTOR_SET.has(rawPort.connectorType) &&
          isSignalType(rawPort.signalType) &&
          typeof rawPort.direction === 'string' && DIRECTION_SET.has(rawPort.direction) &&
          typeof rawPort.side === 'string' && SIDE_SET.has(rawPort.side);
        if (!portOk) {
          issues.push(issue('error', 'MALFORMED_CONNECTION_PORT', `Port "${portId}" on "${deviceId}" has invalid name, connector, signal, direction or side.`, portId));
          return;
        }
        entry.portDefs.set(portId, {
          id: portId,
          name: rawPort.name as string,
          connectorType: rawPort.connectorType as ConnectorType,
          signalType: rawPort.signalType as SignalType,
          direction: rawPort.direction as ConnectionPortDirection,
          side: rawPort.side as ConnectionPortSide,
        });
      });
    }
    if (!devices.has(deviceId)) devices.set(deviceId, entry);
  });
  return devices;
};

const parseEndpoint = (value: unknown): ConnectionDiagramEndpoint | null => {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.deviceId) || !isNonEmptyString(value.portId)) return null;
  return { deviceId: value.deviceId, portId: value.portId };
};

const validateDiagramCables = (
  rawCables: unknown[],
  devices: Map<string, DeviceEntry>,
  issues: ValidationIssue[],
): void => {
  const cableIds = new Set<string>();
  rawCables.forEach((raw, index) => {
    if (!isRecord(raw)) {
      issues.push(issue('error', 'MALFORMED_CONNECTION_CABLE', `Connection cable #${index + 1} is not an object.`));
      return;
    }
    const cableId = isNonEmptyString(raw.id) ? raw.id : undefined;
    if (!cableId) {
      issues.push(issue('error', 'MALFORMED_CONNECTION_CABLE', `Connection cable #${index + 1} has no id.`));
      return;
    }
    if (cableIds.has(cableId)) {
      issues.push(issue('error', 'DUPLICATE_CONNECTION_CABLE_ID', `Duplicate connection cable id "${cableId}".`, cableId));
    }
    cableIds.add(cableId);

    const from = parseEndpoint(raw.from);
    const to = parseEndpoint(raw.to);
    if (!from || !to) {
      issues.push(issue('error', 'MALFORMED_CONNECTION_CABLE', `Connection cable "${cableId}" needs device and port ids on both ends.`, cableId));
    }
    if (raw.lengthM !== undefined) {
      if (typeof raw.lengthM !== 'number' || !Number.isFinite(raw.lengthM) || raw.lengthM < 0) {
        issues.push(issue('error', 'INVALID_CONNECTION_LENGTH', `Connection cable "${cableId}" has an invalid length; use a non-negative number of meters or leave it blank.`, cableId));
      }
    }
    if (raw.signalType !== undefined && !isSignalType(raw.signalType)) {
      issues.push(issue('error', 'INVALID_CONNECTION_SIGNAL', `Connection cable "${cableId}" has an unknown signal type.`, cableId));
    }
    if (raw.cableProfileId !== undefined && !isNonEmptyString(raw.cableProfileId)) {
      issues.push(issue('error', 'MALFORMED_CONNECTION_CABLE', `Connection cable "${cableId}" has an invalid cable profile id.`, cableId));
    }

    if (!from || !to) return;
    const fromEntry = devices.get(from.deviceId);
    const toEntry = devices.get(to.deviceId);
    const fromPort = fromEntry?.portDefs.get(from.portId);
    const toPort = toEntry?.portDefs.get(to.portId);
    if (!fromEntry) {
      issues.push(issue('error', 'DANGLING_CONNECTION_DEVICE_REF', `Cable "${cableId}" starts at missing device "${from.deviceId}".`, cableId));
    } else if (!fromEntry.ports.has(from.portId)) {
      issues.push(issue('error', 'DANGLING_CONNECTION_PORT_REF', `Cable "${cableId}" starts at missing port "${from.portId}" on device "${from.deviceId}".`, cableId));
    }
    if (!toEntry) {
      issues.push(issue('error', 'DANGLING_CONNECTION_DEVICE_REF', `Cable "${cableId}" ends at missing device "${to.deviceId}".`, cableId));
    } else if (!toEntry.ports.has(to.portId)) {
      issues.push(issue('error', 'DANGLING_CONNECTION_PORT_REF', `Cable "${cableId}" ends at missing port "${to.portId}" on device "${to.deviceId}".`, cableId));
    }

    if (isNonEmptyString(raw.cableProfileId) && !findCableProfile(raw.cableProfileId)) {
      issues.push(issue('warning', 'UNKNOWN_CONNECTION_CABLE_PROFILE', `Cable "${cableId}" references unknown cable profile "${raw.cableProfileId}".`, cableId));
    }

    if (fromPort && toPort) {
      const profile = findCableProfile(isNonEmptyString(raw.cableProfileId) ? raw.cableProfileId : undefined);
      const compatibility = validateConnectionCompatibility(
        { connectorType: fromPort.connectorType, signalType: fromPort.signalType, direction: fromPort.direction },
        { connectorType: toPort.connectorType, signalType: toPort.signalType, direction: toPort.direction },
        profile,
      );
      for (const finding of compatibility) {
        issues.push(issue('warning', finding.code, finding.message, cableId));
      }
      if (profile?.supportedSignalTypes?.length && isSignalType(raw.signalType) && !profile.supportedSignalTypes.includes(raw.signalType)) {
        issues.push(issue('warning', 'CABLE_SIGNAL_NOT_SUPPORTED', `Cable "${cableId}" overrides its signal to ${raw.signalType}, which cable "${profile.name}" does not support.`, cableId));
      }
    }
  });
};

const validateDiagram = (diagram: unknown, index: number, issues: ValidationIssue[]): void => {
  if (!isRecord(diagram)) {
    issues.push(issue('error', 'MALFORMED_CONNECTION_DIAGRAM', `Connection diagram #${index + 1} is not an object.`));
    return;
  }
  const rawId = isNonEmptyString(diagram.id) ? diagram.id : undefined;
  if (!rawId) {
    issues.push(issue('error', 'MALFORMED_CONNECTION_DIAGRAM', `Connection diagram #${index + 1} has no id.`));
  }
  if (!isNonEmptyString(diagram.name)) {
    issues.push(issue('error', 'MALFORMED_CONNECTION_DIAGRAM', `Connection diagram "${rawId ?? index + 1}" has no name.`, rawId));
  }
  let devices = new Map<string, DeviceEntry>();
  if (!Array.isArray(diagram.devices)) {
    issues.push(issue('error', 'MALFORMED_CONNECTION_DIAGRAM', `Connection diagram "${rawId ?? index + 1}" has no device list.`, rawId));
  } else {
    devices = validateDiagramDevices(diagram.devices, rawId, issues);
  }
  if (!Array.isArray(diagram.cables)) {
    issues.push(issue('error', 'MALFORMED_CONNECTION_DIAGRAM', `Connection diagram "${rawId ?? index + 1}" has no cable list.`, rawId));
    return;
  }
  validateDiagramCables(diagram.cables, devices, issues);
};

/** Validate every connection diagram carried by a project. */
export const validateConnectionDiagrams = (project: Project): ValidationIssue[] => {
  const raw = (project as { connectionDiagrams?: unknown }).connectionDiagrams;
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    return [issue('error', 'MALFORMED_CONNECTION_DIAGRAMS', 'The connection diagrams field must be an array.', project.id)];
  }
  const issues: ValidationIssue[] = [];
  const diagramIds = new Set<string>();
  raw.forEach((diagram, index) => {
    if (isRecord(diagram) && isNonEmptyString(diagram.id)) {
      if (diagramIds.has(diagram.id)) {
        issues.push(issue('error', 'DUPLICATE_CONNECTION_DIAGRAM_ID', `Duplicate connection diagram id "${diagram.id}".`, diagram.id));
      }
      diagramIds.add(diagram.id);
    }
    validateDiagram(diagram, index, issues);
  });
  return issues;
};

export const isKnownConnectionDeviceKind = (value: unknown): value is ConnectionDeviceKind =>
  typeof value === 'string' && DEVICE_KIND_SET.has(value);
