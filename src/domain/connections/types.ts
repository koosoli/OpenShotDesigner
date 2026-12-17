/**
 * Technical connections domain types (broadcast / AV signal-flow diagrams and
 * patch lists).
 *
 * A project can carry several connection diagrams. Each diagram is a plain
 * document: devices placed in diagram units (world pixels), typed ports on the
 * devices, and cables linking two ports. Geometry is derived - routes are
 * computed from device boxes and ports, never persisted - while the patch list
 * is derived from the ports and cables (metres are only ever the explicit
 * `lengthM` a person typed, never inferred from screen positions).
 *
 * Canonical units: diagram coordinates are unitless layout pixels at a fixed
 * virtual scale; explicit cable lengths are meters (`lengthM`). See
 * `src/domain/units.ts` and AGENTS.md rule 14.
 */
import type { ConnectorType, SignalType } from '../cable';

export type ConnectionPortDirection = 'input' | 'output' | 'bidirectional';
export type ConnectionPortSide = 'left' | 'right' | 'top' | 'bottom';

export const CONNECTION_PORT_DIRECTIONS = ['input', 'output', 'bidirectional'] as const;
export const CONNECTION_PORT_SIDES = ['left', 'right', 'top', 'bottom'] as const;

/** Broad equipment role, used for icons and default port presets. */
export const CONNECTION_DEVICE_KINDS = [
  'source',
  'switcher',
  'audio',
  'network',
  'recorder',
  'computer',
  'display',
  'speaker',
  'converter',
  'distro',
  'internet',
  'other',
] as const;
export type ConnectionDeviceKind = (typeof CONNECTION_DEVICE_KINDS)[number];

/** One physical connector on a diagram device. */
export interface ConnectionDiagramPort {
  id: string;
  name: string;
  connectorType: ConnectorType;
  signalType: SignalType;
  direction: ConnectionPortDirection;
  /** Which edge of the device box the port sits on. */
  side: ConnectionPortSide;
}

export interface ConnectionDiagramDevice {
  id: string;
  label: string;
  subtitle?: string;
  kind: ConnectionDeviceKind;
  /** Top-left corner in diagram units. */
  x: number;
  y: number;
  width: number;
  height: number;
  ports: ConnectionDiagramPort[];
  notes?: string;
  /** Optional colour override (#rrggbb); absent means the default colour of the kind. */
  color?: string;
}

/** One end of a cable: a device plus one of its ports. */
export interface ConnectionDiagramEndpoint {
  deviceId: string;
  portId: string;
}

export interface ConnectionDiagramCable {
  id: string;
  from: ConnectionDiagramEndpoint;
  to: ConnectionDiagramEndpoint;
  /** Custom label; absent means the patch list derives one from the endpoints. */
  label?: string;
  /** Overrides the signal type carried (otherwise the `from` port's signal). */
  signalType?: SignalType;
  /** References a cable profile id from the shared cable catalogue. */
  cableProfileId?: string;
  /** Explicit run length in meters. Never inferred from the diagram. */
  lengthM?: number;
  notes?: string;
}

export interface ConnectionDiagram {
  id: string;
  name: string;
  description?: string;
  devices: ConnectionDiagramDevice[];
  cables: ConnectionDiagramCable[];
}
