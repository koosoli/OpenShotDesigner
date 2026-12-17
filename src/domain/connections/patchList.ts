/**
 * Patch list derivation: one row per cable, resolved against the diagram's
 * devices and ports, enriched with cable-profile compatibility warnings and
 * long-run advisories.
 *
 * Rules that matter:
 * - The patch list and the diagram cannot disagree because the list is
 *   derived, never stored separately.
 * - Lengths are only ever the explicit `cable.lengthM` someone typed. Nothing
 *   here converts diagram coordinates into meters (AGENTS.md rule 13).
 * - Compatibility findings are warnings, never errors: adapters are allowed
 *   (see `validateConnectionCompatibility` in `domain/cable`).
 * - Advisories are planning aids, not engineering certification (rule 15).
 */
import {
  validateConnectionCompatibility,
  type ConnectorType,
  type SignalType,
} from '../cable';
import { CONNECTOR_LABELS, SIGNAL_TYPE_META } from './catalog';
import { effectiveCableSignal, findCableProfile, findDevice, findPort } from './model';
import type {
  ConnectionDiagram,
  ConnectionDiagramCable,
  ConnectionDiagramEndpoint,
  ConnectionPortDirection,
} from './types';

/** Planning advisory disclaimer shown on the patch list and in exports. */
export const CONNECTIONS_DISCLAIMER =
  'Planning aid only. Verify connector mating, signal reach, power and rigging with the responsible engineers before show time.';

export const DEFAULT_RUN_ADVISORY_M = 100;

/**
 * Conservative planning thresholds per signal (meters). Exceeding one raises
 * an advisory in the patch list; it never blocks a cable. These are rules of
 * thumb to prompt a check, not statements about any specific product.
 */
export const RUN_ADVISORY_M: Record<SignalType, number> = {
  SDI: 100,
  HDMI_VIDEO: 15,
  ANALOG_AUDIO: 100,
  AES_EBU: 100,
  SPEAKER_LEVEL: 50,
  DMX512: 300,
  ETHERNET: 100,
  DANTE: 100,
  AES67: 100,
  ARTNET: 100,
  SACN: 100,
  SMPTE_CAMERA: 500,
  TIMECODE: 100,
  GENLOCK: 100,
  TALLY: 100,
  INTERCOM: 100,
  NDI: 100,
  SMPTE_ST2110: 2000,
  MADI: 500,
  POWER_AC: 50,
  OTHER: DEFAULT_RUN_ADVISORY_M,
};

export const runAdvisoryM = (signalType: SignalType): number =>
  RUN_ADVISORY_M[signalType] ?? DEFAULT_RUN_ADVISORY_M;

export interface PatchRowEndpoint {
  deviceId: string;
  deviceLabel: string;
  portId: string;
  portName: string;
  connectorType: ConnectorType;
  signalType: SignalType;
  direction: ConnectionPortDirection;
  /** False when the device or port could not be resolved (dangling reference). */
  resolved: boolean;
}

export interface ConnectionPatchRow {
  cableId: string;
  /** 1-based position in the diagram's cable list. */
  index: number;
  /** Display label: the custom label, else a derived endpoint summary. */
  label: string;
  /** The user's own label when set; empty for a derived label. */
  explicitLabel?: string;
  from: PatchRowEndpoint;
  to: PatchRowEndpoint;
  profileId?: string;
  profileName?: string;
  /** Explicit run length in meters; undefined when nobody entered one. */
  lengthM?: number;
  /** Effective signal carried (cable override, else the source port's signal). */
  signalType: SignalType;
  /** Explicit cable signal override, when set. */
  signalOverride?: SignalType;
  notes?: string;
  /** Compatibility / unknown-profile warnings. */
  warnings: string[];
  /** Long-run advisory text, when an explicit length exceeds the threshold. */
  advisory?: string;
  /** True when either endpoint references a missing device or port. */
  dangling: boolean;
}

const missingEndpoint = (ref: ConnectionDiagramEndpoint): PatchRowEndpoint => ({
  deviceId: ref.deviceId,
  deviceLabel: '(missing device)',
  portId: ref.portId,
  portName: '(missing port)',
  connectorType: 'OTHER',
  signalType: 'OTHER',
  direction: 'bidirectional',
  resolved: false,
});

const resolveEndpoint = (
  diagram: ConnectionDiagram,
  ref: ConnectionDiagramEndpoint,
  role: 'source' | 'destination',
  warnings: string[],
): PatchRowEndpoint => {
  const device = findDevice(diagram, ref.deviceId);
  if (!device) {
    warnings.push(`CABLE_DANGLING_ENDPOINT: ${role} device "${ref.deviceId}" is missing from the diagram.`);
    return missingEndpoint(ref);
  }
  const port = findPort(device, ref.portId);
  if (!port) {
    warnings.push(`CABLE_DANGLING_ENDPOINT: ${role} port "${ref.portId}" is missing on "${device.label}".`);
    return {
      deviceId: device.id,
      deviceLabel: device.label,
      portId: ref.portId,
      portName: '(missing port)',
      connectorType: 'OTHER',
      signalType: 'OTHER',
      direction: 'bidirectional',
      resolved: false,
    };
  }
  return {
    deviceId: device.id,
    deviceLabel: device.label,
    portId: port.id,
    portName: port.name,
    connectorType: port.connectorType,
    signalType: port.signalType,
    direction: port.direction,
    resolved: true,
  };
};

const derivedLabel = (from: PatchRowEndpoint, to: PatchRowEndpoint): string =>
  `${from.deviceLabel} ${from.portName} -> ${to.deviceLabel} ${to.portName}`;

const rowWarningsFor = (
  cable: ConnectionDiagramCable,
  from: PatchRowEndpoint,
  to: PatchRowEndpoint,
): string[] => {
  const warnings: string[] = [];
  if (!from.resolved || !to.resolved) return warnings;
  const profile = findCableProfile(cable.cableProfileId);
  if (cable.cableProfileId && !profile) {
    warnings.push(`CABLE_PROFILE_UNKNOWN: Cable profile "${cable.cableProfileId}" is not in the cable catalogue.`);
  }
  const issues = validateConnectionCompatibility(
    { connectorType: from.connectorType, signalType: from.signalType, direction: from.direction },
    { connectorType: to.connectorType, signalType: to.signalType, direction: to.direction },
    profile,
  );
  for (const item of issues) {
    if (!warnings.includes(item.message)) warnings.push(item.message);
  }
  if (profile?.supportedSignalTypes?.length && cable.signalType && !profile.supportedSignalTypes.includes(cable.signalType)) {
    const message = `CABLE_SIGNAL_NOT_SUPPORTED: Cable signal ${cable.signalType} is not supported by "${profile.name}" (${profile.supportedSignalTypes.join(', ')}).`;
    if (!warnings.includes(message)) warnings.push(message);
  }
  return warnings;
};

/** Derive the complete editable patch list for one diagram. */
export const buildConnectionPatchRows = (diagram: ConnectionDiagram): ConnectionPatchRow[] =>
  diagram.cables.map((cable, position) => {
    const warnings: string[] = [];
    const from = resolveEndpoint(diagram, cable.from, 'source', warnings);
    const to = resolveEndpoint(diagram, cable.to, 'destination', warnings);
    const profile = findCableProfile(cable.cableProfileId);
    const effectiveSignal = effectiveCableSignal(diagram, cable);
    const signalType: SignalType = cable.signalType ?? (from.resolved ? from.signalType : effectiveSignal);
    warnings.push(...rowWarningsFor(cable, from, to));
    const explicitLabel = cable.label?.trim() ? cable.label.trim() : undefined;
    const lengthM = cable.lengthM;
    let advisory: string | undefined;
    if (lengthM !== undefined && Number.isFinite(lengthM)) {
      const threshold = runAdvisoryM(signalType);
      if (lengthM > threshold) {
        advisory = `Long run: ${formatMeters(lengthM)} exceeds the ${threshold} m planning advisory for ${SIGNAL_TYPE_META[signalType].label}. Verify signal reach.`;
      }
    }
    const label = explicitLabel ?? derivedLabel(from, to);
    return {
      cableId: cable.id,
      index: position + 1,
      label,
      ...(explicitLabel ? { explicitLabel } : {}),
      from,
      to,
      ...(cable.cableProfileId ? { profileId: cable.cableProfileId } : {}),
      ...(profile ? { profileName: profile.name } : {}),
      ...(lengthM !== undefined ? { lengthM } : {}),
      signalType,
      ...(cable.signalType ? { signalOverride: cable.signalType } : {}),
      ...(cable.notes?.trim() ? { notes: cable.notes } : {}),
      warnings,
      ...(advisory ? { advisory } : {}),
      dangling: !from.resolved || !to.resolved,
    };
  });

export const formatMeters = (lengthM: number): string => {
  if (!Number.isFinite(lengthM)) return '?';
  return `${Number(lengthM.toFixed(2))} m`;
};

export const formatSignalLabel = (connectorType: ConnectorType): string =>
  CONNECTOR_LABELS[connectorType] ?? connectorType;

/** Human summary of a row's warnings plus advisory, for table cells. */
export const patchRowNotes = (row: ConnectionPatchRow): string[] => [
  ...(row.advisory ? [row.advisory] : []),
  ...row.warnings,
];
