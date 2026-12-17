/**
 * Catalogues for technical connection diagrams: signal metadata (label, short
 * code, colour, default connector), connector labels and per-kind device
 * presets.
 *
 * Pure data, no React. Colours are mid-tone so they remain legible on both the
 * light and dark canvas themes and in PDF output.
 */
import type { ConnectorType, SignalType } from '../cable';
import type {
  ConnectionDeviceKind,
  ConnectionDiagramPort,
  ConnectionPortDirection,
  ConnectionPortSide,
} from './types';

export interface SignalTypeMeta {
  id: SignalType;
  label: string;
  short: string;
  color: string;
  defaultConnector: ConnectorType;
  description: string;
}

export const SIGNAL_TYPE_META: Record<SignalType, SignalTypeMeta> = {
  SDI: {
    id: 'SDI',
    label: 'SDI video',
    short: 'SDI',
    color: '#2563eb',
    defaultConnector: 'BNC',
    description: 'Serial digital video over coax (3G/6G/12G depends on cable and gear).',
  },
  HDMI_VIDEO: {
    id: 'HDMI_VIDEO',
    label: 'HDMI video',
    short: 'HDMI',
    color: '#7c3aed',
    defaultConnector: 'HDMI',
    description: 'Uncompressed HDMI video.',
  },
  ANALOG_AUDIO: {
    id: 'ANALOG_AUDIO',
    label: 'Analog audio',
    short: 'AUD',
    color: '#059669',
    defaultConnector: 'XLR3',
    description: 'Balanced microphone or line-level audio.',
  },
  AES_EBU: {
    id: 'AES_EBU',
    label: 'AES/EBU digital audio',
    short: 'AES',
    color: '#0d9488',
    defaultConnector: 'XLR3',
    description: 'Balanced digital audio (AES3).',
  },
  SPEAKER_LEVEL: {
    id: 'SPEAKER_LEVEL',
    label: 'Speaker level',
    short: 'SPK',
    color: '#ea580c',
    defaultConnector: 'SPEAKON',
    description: 'Amplified speaker-level output.',
  },
  DMX512: {
    id: 'DMX512',
    label: 'DMX512',
    short: 'DMX',
    color: '#b45309',
    defaultConnector: 'XLR5',
    description: 'Lighting control data.',
  },
  ETHERNET: {
    id: 'ETHERNET',
    label: 'Ethernet',
    short: 'ETH',
    color: '#0284c7',
    defaultConnector: 'RJ45',
    description: 'General IP network.',
  },
  DANTE: {
    id: 'DANTE',
    label: 'Dante audio-over-IP',
    short: 'DNT',
    color: '#16a34a',
    defaultConnector: 'RJ45',
    description: 'Dante audio networking.',
  },
  AES67: {
    id: 'AES67',
    label: 'AES67 audio-over-IP',
    short: 'A67',
    color: '#0f766e',
    defaultConnector: 'RJ45',
    description: 'AES67 interoperable audio-over-IP.',
  },
  ARTNET: {
    id: 'ARTNET',
    label: 'Art-Net',
    short: 'ART',
    color: '#ca8a04',
    defaultConnector: 'RJ45',
    description: 'Art-Net lighting control over IP.',
  },
  SACN: {
    id: 'SACN',
    label: 'sACN (E1.31)',
    short: 'sACN',
    color: '#a16207',
    defaultConnector: 'RJ45',
    description: 'Streaming ACN lighting control over IP.',
  },
  SMPTE_CAMERA: {
    id: 'SMPTE_CAMERA',
    label: 'SMPTE camera fiber',
    short: 'CAM',
    color: '#c026d3',
    defaultConnector: 'SMPTE_FIBER',
    description: 'Hybrid camera fiber carrying video, power, tally and comms.',
  },
  TIMECODE: {
    id: 'TIMECODE',
    label: 'Timecode',
    short: 'LTC',
    color: '#a21caf',
    defaultConnector: 'XLR3',
    description: 'Linear timecode.',
  },
  GENLOCK: {
    id: 'GENLOCK',
    label: 'Genlock / reference',
    short: 'REF',
    color: '#dc2626',
    defaultConnector: 'BNC',
    description: 'Black burst or tri-level reference.',
  },
  TALLY: {
    id: 'TALLY',
    label: 'Tally',
    short: 'TALLY',
    color: '#db2777',
    defaultConnector: 'RJ45',
    description: 'Tally signalling.',
  },
  INTERCOM: {
    id: 'INTERCOM',
    label: 'Intercom',
    short: 'COM',
    color: '#65a30d',
    defaultConnector: 'XLR5',
    description: 'Partyline or matrix intercom.',
  },
  NDI: {
    id: 'NDI',
    label: 'NDI',
    short: 'NDI',
    color: '#06b6d4',
    defaultConnector: 'RJ45',
    description: 'Network Device Interface video over IP.',
  },
  SMPTE_ST2110: {
    id: 'SMPTE_ST2110',
    label: 'SMPTE ST 2110',
    short: '2110',
    color: '#4f46e5',
    defaultConnector: 'LC_FIBER',
    description: 'Professional media over managed IP networks.',
  },
  MADI: {
    id: 'MADI',
    label: 'MADI',
    short: 'MADI',
    color: '#047857',
    defaultConnector: 'LC_FIBER',
    description: 'Multichannel Audio Digital Interface.',
  },
  POWER_AC: {
    id: 'POWER_AC',
    label: 'AC power',
    short: 'PWR',
    color: '#991b1b',
    defaultConnector: 'POWERCON_TRUE1',
    description: 'Mains power distribution.',
  },
  OTHER: {
    id: 'OTHER',
    label: 'Other / custom',
    short: 'OTHER',
    color: '#64748b',
    defaultConnector: 'OTHER',
    description: 'Unclassified signal; label the port clearly.',
  },
};

/** Canonical display order for signal pickers. */
export const SIGNAL_TYPE_ORDER: SignalType[] = [
  'SDI', 'HDMI_VIDEO', 'SMPTE_CAMERA', 'SMPTE_ST2110', 'NDI', 'ETHERNET',
  'DANTE', 'AES67', 'ANALOG_AUDIO', 'AES_EBU', 'MADI', 'SPEAKER_LEVEL',
  'TIMECODE', 'GENLOCK', 'TALLY', 'INTERCOM', 'DMX512', 'ARTNET', 'SACN',
  'POWER_AC', 'OTHER',
];

export const signalColor = (signal: SignalType): string =>
  SIGNAL_TYPE_META[signal]?.color ?? SIGNAL_TYPE_META.OTHER.color;

export const CONNECTOR_LABELS: Record<ConnectorType, string> = {
  BNC: 'BNC',
  HDMI: 'HDMI',
  XLR3: 'XLR 3-pin',
  XLR5: 'XLR 5-pin',
  RJ45: 'RJ45',
  LC_FIBER: 'LC fiber',
  SMPTE_FIBER: 'SMPTE fiber',
  SPEAKON: 'SpeakON',
  SOCAPEX: 'Socapec',
  POWERCON: 'PowerCON',
  POWERCON_TRUE1: 'PowerCON TRUE1',
  SCHUKO: 'Schuko',
  CEE16: 'CEE 16A',
  CEE32: 'CEE 32A',
  CEE63: 'CEE 63A',
  CEE125: 'CEE 125A',
  OTHER: 'Other',
};

export const CONNECTOR_ORDER: ConnectorType[] = [
  'BNC', 'HDMI', 'XLR3', 'XLR5', 'RJ45', 'LC_FIBER', 'SMPTE_FIBER', 'SPEAKON',
  'SOCAPEX', 'POWERCON', 'POWERCON_TRUE1', 'SCHUKO', 'CEE16', 'CEE32', 'CEE63',
  'CEE125', 'OTHER',
];

export const PORT_DIRECTION_LABELS: Record<ConnectionPortDirection, string> = {
  input: 'Input',
  output: 'Output',
  bidirectional: 'Bidirectional',
};

export const PORT_SIDE_LABELS: Record<ConnectionPortSide, string> = {
  left: 'Left',
  right: 'Right',
  top: 'Top',
  bottom: 'Bottom',
};

export const DEVICE_KIND_LABELS: Record<ConnectionDeviceKind, string> = {
  source: 'Source / player',
  switcher: 'Switcher / vision mixer',
  audio: 'Audio mixer / processor',
  network: 'Network / switch',
  recorder: 'Recorder',
  computer: 'Computer / streaming',
  display: 'Display / monitor',
  speaker: 'Speakers / PA',
  converter: 'Converter',
  distro: 'Signal distribution',
  internet: 'Internet / gateway',
  other: 'Other equipment',
};

export interface PortPreset {
  name: string;
  connectorType: ConnectorType;
  signalType: SignalType;
  direction: ConnectionPortDirection;
  side: ConnectionPortSide;
}

export interface DeviceKindPreset {
  label: (existing: number) => string;
  width: number;
  height: number;
  ports: PortPreset[];
}

const port = (
  name: string,
  signalType: SignalType,
  direction: ConnectionPortDirection,
  side: ConnectionPortSide,
  connectorType: ConnectorType = SIGNAL_TYPE_META[signalType].defaultConnector,
): PortPreset => ({ name, connectorType, signalType, direction, side });

export const DEVICE_KIND_PRESETS: Record<ConnectionDeviceKind, DeviceKindPreset> = {
  source: {
    label: (n) => `Source ${n}`,
    width: 180,
    height: 88,
    ports: [
      port('SDI OUT', 'SDI', 'output', 'right'),
      port('REF IN', 'GENLOCK', 'input', 'left'),
    ],
  },
  switcher: {
    label: (n) => `Switcher ${n}`,
    width: 220,
    height: 132,
    ports: [
      port('IN 1', 'SDI', 'input', 'left'),
      port('IN 2', 'SDI', 'input', 'left'),
      port('IN 3', 'SDI', 'input', 'left'),
      port('PGM OUT', 'SDI', 'output', 'right'),
      port('AUX OUT', 'SDI', 'output', 'right'),
      port('TALLY', 'TALLY', 'output', 'right'),
      port('CONTROL', 'ETHERNET', 'bidirectional', 'top'),
    ],
  },
  audio: {
    label: (n) => `Audio mixer ${n}`,
    width: 220,
    height: 132,
    ports: [
      port('MIC 1 IN', 'ANALOG_AUDIO', 'input', 'left'),
      port('MIC 2 IN', 'ANALOG_AUDIO', 'input', 'left'),
      port('AUX IN', 'ANALOG_AUDIO', 'input', 'left'),
      port('MIX OUT', 'ANALOG_AUDIO', 'output', 'right'),
      port('REC OUT', 'ANALOG_AUDIO', 'output', 'right'),
      port('ETH', 'ETHERNET', 'bidirectional', 'top'),
    ],
  },
  network: {
    label: (n) => `Network switch ${n}`,
    width: 200,
    height: 120,
    ports: [
      port('UPLINK', 'ETHERNET', 'bidirectional', 'left'),
      port('PORT 1', 'ETHERNET', 'bidirectional', 'right'),
      port('PORT 2', 'ETHERNET', 'bidirectional', 'right'),
      port('PORT 3', 'ETHERNET', 'bidirectional', 'right'),
      port('PORT 4', 'ETHERNET', 'bidirectional', 'right'),
    ],
  },
  recorder: {
    label: (n) => `Recorder ${n}`,
    width: 200,
    height: 104,
    ports: [
      port('SDI IN', 'SDI', 'input', 'left'),
      port('SDI OUT', 'SDI', 'output', 'right'),
      port('REF IN', 'GENLOCK', 'input', 'left'),
      port('ETH', 'ETHERNET', 'bidirectional', 'top'),
    ],
  },
  computer: {
    label: (n) => `Computer ${n}`,
    width: 200,
    height: 104,
    ports: [
      port('SDI OUT', 'SDI', 'output', 'right'),
      port('HDMI OUT', 'HDMI_VIDEO', 'output', 'right'),
      port('AUDIO OUT', 'ANALOG_AUDIO', 'output', 'right'),
      port('ETH', 'ETHERNET', 'bidirectional', 'top'),
    ],
  },
  display: {
    label: (n) => `Display ${n}`,
    width: 190,
    height: 88,
    ports: [
      port('SDI IN', 'SDI', 'input', 'left'),
      port('HDMI IN', 'HDMI_VIDEO', 'input', 'left'),
    ],
  },
  speaker: {
    label: (n) => `Speakers ${n}`,
    width: 190,
    height: 88,
    ports: [
      port('LINE IN', 'ANALOG_AUDIO', 'input', 'left'),
      port('SPEAKER IN', 'SPEAKER_LEVEL', 'input', 'left'),
    ],
  },
  converter: {
    label: (n) => `Converter ${n}`,
    width: 180,
    height: 88,
    ports: [
      port('IN', 'SDI', 'input', 'left'),
      port('OUT', 'HDMI_VIDEO', 'output', 'right'),
    ],
  },
  distro: {
    label: (n) => `Distribution ${n}`,
    width: 200,
    height: 132,
    ports: [
      port('IN', 'SDI', 'input', 'left'),
      port('OUT 1', 'SDI', 'output', 'right'),
      port('OUT 2', 'SDI', 'output', 'right'),
      port('OUT 3', 'SDI', 'output', 'right'),
      port('OUT 4', 'SDI', 'output', 'right'),
    ],
  },
  internet: {
    label: (n) => `Gateway ${n}`,
    width: 180,
    height: 88,
    ports: [
      port('LAN', 'ETHERNET', 'bidirectional', 'left'),
      port('WAN', 'ETHERNET', 'bidirectional', 'right'),
    ],
  },
  other: {
    label: (n) => `Equipment ${n}`,
    width: 180,
    height: 88,
    ports: [
      port('PORT 1', 'OTHER', 'bidirectional', 'right'),
      port('PORT 2', 'OTHER', 'bidirectional', 'left'),
    ],
  },
};

export const newPortFromPreset = (preset: PortPreset, id: string): ConnectionDiagramPort => ({
  id,
  ...preset,
});
