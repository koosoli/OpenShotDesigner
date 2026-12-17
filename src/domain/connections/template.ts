/**
 * Bundled example diagram: a live broadcast / venue signal flow inspired by
 * the classic hand-drawn "technical connections" sheets. It exists so the
 * Technical Connections workspace opens with a real, editable diagram instead
 * of an empty grid, and doubles as the example content for
 * "Fill with example data".
 *
 * Every call creates fresh ids from the central ID service.
 */
import type { ConnectorType, SignalType } from '../cable';
import {
  createConnectionCable,
  createConnectionDiagram,
  createDiagramDevice,
  makePort,
  suggestedCableProfileId,
} from './model';
import type {
  ConnectionDeviceKind,
  ConnectionDiagram,
  ConnectionDiagramDevice,
  ConnectionDiagramPort,
  ConnectionPortDirection,
  ConnectionPortSide,
} from './types';

interface PortSpec {
  key: string;
  name: string;
  signal: SignalType;
  direction: ConnectionPortDirection;
  side: ConnectionPortSide;
  connector?: ConnectorType;
}

interface CableSpec {
  label?: string;
  lengthM?: number;
  notes?: string;
  signal?: SignalType;
  profileId?: string;
}

export const createExampleConnectionDiagram = (): ConnectionDiagram => {
  const diagram = createConnectionDiagram(
    'Live broadcast - signal flow',
    'Example TV / live event technical connections: cameras, audio, switcher, playout, web stream, distribution, network and venue PA. Edit freely.',
  );
  const devices = new Map<string, ConnectionDiagramDevice>();
  const portIds = new Map<string, string>();

  const addDevice = (
    key: string,
    kind: ConnectionDeviceKind,
    label: string,
    x: number,
    y: number,
    width: number,
    height: number,
    ports: PortSpec[],
    subtitle?: string,
  ): void => {
    const builtPorts: ConnectionDiagramPort[] = ports.map((spec) =>
      makePort(spec.name, spec.signal, spec.direction, spec.side, spec.connector),
    );
    const device = createDiagramDevice(kind, {
      label,
      x,
      y,
      width,
      height,
      ...(subtitle ? { subtitle } : {}),
      ports: builtPorts,
    });
    ports.forEach((spec, index) => portIds.set(`${key}:${spec.key}`, builtPorts[index].id));
    devices.set(key, device);
    diagram.devices.push(device);
  };

  const addCable = (
    fromKey: string,
    fromPortKey: string,
    toKey: string,
    toPortKey: string,
    spec: CableSpec = {},
  ): void => {
    const fromDevice = devices.get(fromKey);
    const toDevice = devices.get(toKey);
    const fromPortId = portIds.get(`${fromKey}:${fromPortKey}`);
    const toPortId = portIds.get(`${toKey}:${toPortKey}`);
    if (!fromDevice || !toDevice || !fromPortId || !toPortId) {
      throw new Error(`connections template: unknown endpoint ${fromKey}:${fromPortKey} -> ${toKey}:${toPortKey}`);
    }
    const fromPort = fromDevice.ports.find((port) => port.id === fromPortId);
    const signal = spec.signal ?? fromPort?.signalType ?? 'OTHER';
    const profileId = spec.profileId ?? suggestedCableProfileId(signal);
    diagram.cables.push(createConnectionCable({
      from: { deviceId: fromDevice.id, portId: fromPortId },
      to: { deviceId: toDevice.id, portId: toPortId },
      ...(spec.label ? { label: spec.label } : {}),
      ...(spec.signal ? { signalType: spec.signal } : {}),
      ...(profileId ? { cableProfileId: profileId } : {}),
      ...(spec.lengthM !== undefined ? { lengthM: spec.lengthM } : {}),
      ...(spec.notes ? { notes: spec.notes } : {}),
    }));
  };

  // --- Sources: cameras and microphones ------------------------------------
  addDevice('cam1', 'source', 'CAM 1', 60, 40, 200, 88, [
    { key: 'ref', name: 'REF IN', signal: 'GENLOCK', direction: 'input', side: 'left' },
    { key: 'out', name: 'SDI OUT', signal: 'SDI', direction: 'output', side: 'right' },
  ], 'Main wide');
  addDevice('cam2', 'source', 'CAM 2', 60, 160, 200, 88, [
    { key: 'ref', name: 'REF IN', signal: 'GENLOCK', direction: 'input', side: 'left' },
    { key: 'out', name: 'SDI OUT', signal: 'SDI', direction: 'output', side: 'right' },
  ], 'Close / handheld');

  addDevice('mic1', 'source', 'MIC 1', 60, 300, 180, 72, [
    { key: 'out', name: 'OUT', signal: 'ANALOG_AUDIO', direction: 'output', side: 'right' },
  ], 'Presenter');
  addDevice('mic2', 'source', 'MIC 2', 60, 400, 180, 72, [
    { key: 'out', name: 'OUT', signal: 'ANALOG_AUDIO', direction: 'output', side: 'right' },
  ], 'Host');
  addDevice('amb', 'source', 'AMB MIC', 60, 500, 180, 72, [
    { key: 'out', name: 'OUT', signal: 'ANALOG_AUDIO', direction: 'output', side: 'right' },
  ], 'Audience ambience');

  addDevice('playoutRtl', 'source', 'PLAYOUT RTL', 60, 620, 200, 88, [
    { key: 'eth', name: 'ETH', signal: 'ETHERNET', direction: 'bidirectional', side: 'top' },
    { key: 'out', name: 'SDI OUT', signal: 'SDI', direction: 'output', side: 'right' },
  ], 'Show playout / Quantel');
  addDevice('playoutWeb', 'source', 'PLAYOUT WEB TV', 60, 740, 200, 88, [
    { key: 'out', name: 'SDI OUT', signal: 'SDI', direction: 'output', side: 'right' },
  ], 'Web playout feed');
  addDevice('obs', 'computer', 'OBS VENUE', 60, 860, 200, 100, [
    { key: 'eth', name: 'ETH', signal: 'ETHERNET', direction: 'bidirectional', side: 'top' },
    { key: 'out', name: 'HDMI OUT', signal: 'HDMI_VIDEO', direction: 'output', side: 'right' },
  ], 'Venue competition feed');

  // --- Core: switcher, audio, encoders, network ----------------------------
  addDevice('atem', 'switcher', 'ATEM SWITCHER', 360, 60, 240, 190, [
    { key: 'in1', name: 'IN 1', signal: 'SDI', direction: 'input', side: 'left' },
    { key: 'in2', name: 'IN 2', signal: 'SDI', direction: 'input', side: 'left' },
    { key: 'in3', name: 'IN 3', signal: 'SDI', direction: 'input', side: 'left' },
    { key: 'in4', name: 'IN 4', signal: 'SDI', direction: 'input', side: 'left' },
    { key: 'audioIn', name: 'AUDIO IN', signal: 'ANALOG_AUDIO', direction: 'input', side: 'left' },
    { key: 'pgm', name: 'PGM OUT', signal: 'SDI', direction: 'output', side: 'right' },
    { key: 'aux', name: 'AUX OUT', signal: 'SDI', direction: 'output', side: 'right' },
    { key: 'mv', name: 'MV OUT', signal: 'SDI', direction: 'output', side: 'right' },
    { key: 'tally', name: 'TALLY OUT', signal: 'TALLY', direction: 'output', side: 'right' },
    { key: 'control', name: 'CONTROL', signal: 'ETHERNET', direction: 'bidirectional', side: 'top' },
  ], 'Vision mixer');
  addDevice('midas', 'audio', 'MIDAS MIXER', 360, 320, 240, 170, [
    { key: 'mic1', name: 'MIC 1 IN', signal: 'ANALOG_AUDIO', direction: 'input', side: 'left' },
    { key: 'mic2', name: 'MIC 2 IN', signal: 'ANALOG_AUDIO', direction: 'input', side: 'left' },
    { key: 'amb', name: 'AMB IN', signal: 'ANALOG_AUDIO', direction: 'input', side: 'left' },
    { key: 'mix', name: 'MIX OUT', signal: 'ANALOG_AUDIO', direction: 'output', side: 'right' },
    { key: 'stream', name: 'STREAM OUT', signal: 'ANALOG_AUDIO', direction: 'output', side: 'right' },
    { key: 'rec', name: 'REC OUT', signal: 'ANALOG_AUDIO', direction: 'output', side: 'right' },
    { key: 'eth', name: 'ETH', signal: 'ETHERNET', direction: 'bidirectional', side: 'top' },
  ], 'FOH audio console');
  addDevice('aviwest', 'converter', 'AVIWEST', 360, 560, 220, 100, [
    { key: 'in', name: 'SDI IN', signal: 'SDI', direction: 'input', side: 'left' },
    { key: 'eth', name: 'ETH OUT', signal: 'ETHERNET', direction: 'output', side: 'right' },
  ], 'Bonded cellular uplink');
  addDevice('lan', 'network', 'LAN SWITCH', 360, 720, 220, 160, [
    { key: 'uplink', name: 'UPLINK', signal: 'ETHERNET', direction: 'bidirectional', side: 'left' },
    { key: 'atem', name: 'ATEM', signal: 'ETHERNET', direction: 'bidirectional', side: 'left' },
    { key: 'mixer', name: 'MIXER', signal: 'ETHERNET', direction: 'bidirectional', side: 'left' },
    { key: 'stream', name: 'STREAM', signal: 'ETHERNET', direction: 'bidirectional', side: 'right' },
    { key: 'nas', name: 'NAS', signal: 'ETHERNET', direction: 'bidirectional', side: 'right' },
    { key: 'recorder', name: 'RECORDER', signal: 'ETHERNET', direction: 'bidirectional', side: 'right' },
    { key: 'upload', name: 'UPLOAD', signal: 'ETHERNET', direction: 'bidirectional', side: 'right' },
    { key: 'control', name: 'CONTROL', signal: 'ETHERNET', direction: 'bidirectional', side: 'right' },
  ], 'Managed gigabit switch');

  // --- Distribution, record, stream ----------------------------------------
  addDevice('distro', 'distro', 'SDI DISTRO (PGM)', 720, 60, 200, 170, [
    { key: 'in', name: 'IN', signal: 'SDI', direction: 'input', side: 'left' },
    { key: 'out1', name: 'OUT 1', signal: 'SDI', direction: 'output', side: 'right' },
    { key: 'out2', name: 'OUT 2', signal: 'SDI', direction: 'output', side: 'right' },
    { key: 'out3', name: 'OUT 3', signal: 'SDI', direction: 'output', side: 'right' },
    { key: 'out4', name: 'OUT 4', signal: 'SDI', direction: 'output', side: 'right' },
    { key: 'out5', name: 'OUT 5', signal: 'SDI', direction: 'output', side: 'right' },
  ], 'PGM distribution amp');
  addDevice('vmix', 'computer', 'VMIX PC', 720, 300, 200, 120, [
    { key: 'sdi', name: 'SDI IN', signal: 'SDI', direction: 'input', side: 'left' },
    { key: 'hdmi', name: 'HDMI IN', signal: 'HDMI_VIDEO', direction: 'input', side: 'left' },
    { key: 'audio', name: 'AUDIO IN', signal: 'ANALOG_AUDIO', direction: 'input', side: 'left' },
    { key: 'pgm', name: 'PGM OUT', signal: 'SDI', direction: 'output', side: 'right' },
    { key: 'eth', name: 'ETH', signal: 'ETHERNET', direction: 'bidirectional', side: 'top' },
  ], 'Web stream mixer');
  addDevice('hyperdeck', 'recorder', 'HYPERDECK', 720, 500, 200, 120, [
    { key: 'sdiIn', name: 'SDI IN', signal: 'SDI', direction: 'input', side: 'left' },
    { key: 'ref', name: 'REF IN', signal: 'GENLOCK', direction: 'input', side: 'left' },
    { key: 'sdiOut', name: 'SDI OUT', signal: 'SDI', direction: 'output', side: 'right' },
    { key: 'eth', name: 'ETH', signal: 'ETHERNET', direction: 'bidirectional', side: 'top' },
  ], 'PGM record deck');
  addDevice('atemControl', 'computer', 'ATEM CONTROL', 720, 720, 200, 110, [
    { key: 'eth', name: 'ETH', signal: 'ETHERNET', direction: 'bidirectional', side: 'left' },
  ], 'Hardware control panel');

  // --- Destinations: monitors, TVs, PA, NAS, internet ----------------------
  addDevice('atemTv', 'display', 'ATEM TELEVISION', 1040, 40, 190, 88, [
    { key: 'in', name: 'SDI IN', signal: 'SDI', direction: 'input', side: 'left' },
  ], 'Gallery monitor');
  addDevice('pgm', 'display', 'PGM MONITOR', 1040, 160, 190, 88, [
    { key: 'in', name: 'SDI IN', signal: 'SDI', direction: 'input', side: 'left' },
  ], 'Programme preview');
  addDevice('mv', 'display', 'M/V', 1040, 280, 190, 88, [
    { key: 'in', name: 'MV IN', signal: 'SDI', direction: 'input', side: 'left' },
  ], 'Multiviewer');
  addDevice('speakers', 'speaker', 'VENUE SPEAKERS', 1040, 420, 190, 88, [
    { key: 'in', name: 'LINE IN', signal: 'ANALOG_AUDIO', direction: 'input', side: 'left' },
  ], 'PA system stage left');
  addDevice('tv1', 'display', 'TV1 RTL', 1040, 560, 190, 88, [
    { key: 'in', name: 'SDI IN', signal: 'SDI', direction: 'input', side: 'left' },
  ], 'Broadcast feed');
  addDevice('tv2', 'display', 'TV2 WEB', 1040, 680, 190, 88, [
    { key: 'in', name: 'SDI IN', signal: 'SDI', direction: 'input', side: 'left' },
  ], 'Web feed monitor');

  addDevice('nas', 'network', 'NAS', 1340, 60, 190, 104, [
    { key: 'eth1', name: 'ETH 1', signal: 'ETHERNET', direction: 'bidirectional', side: 'left' },
    { key: 'eth2', name: 'ETH 2', signal: 'ETHERNET', direction: 'bidirectional', side: 'left' },
  ], 'Shared storage');
  addDevice('upload', 'internet', 'UPLOAD', 1340, 220, 190, 104, [
    { key: 'lan', name: 'LAN', signal: 'ETHERNET', direction: 'bidirectional', side: 'left' },
    { key: 'wan', name: 'WAN', signal: 'ETHERNET', direction: 'bidirectional', side: 'right' },
  ], 'Encoder / upload gateway');
  addDevice('internet', 'internet', 'INTERNET', 1340, 380, 190, 104, [
    { key: 'wan', name: 'WAN', signal: 'ETHERNET', direction: 'bidirectional', side: 'left' },
  ], 'ISP hand-off');

  // --- Cables: video -------------------------------------------------------
  addCable('cam1', 'out', 'atem', 'in1', { label: 'CAM 1', lengthM: 25, notes: 'Camera 1 to switcher input 1.' });
  addCable('cam2', 'out', 'atem', 'in2', { label: 'CAM 2', lengthM: 30 });
  addCable('playoutRtl', 'out', 'atem', 'in3', { label: 'RTL show feed', signal: 'SDI' });
  addCable('playoutWeb', 'out', 'vmix', 'sdi', { label: 'Web playout', lengthM: 25 });
  addCable('obs', 'out', 'vmix', 'hdmi', { label: 'Venue OBS' });
  addCable('vmix', 'pgm', 'atem', 'in4', { label: 'Web PGM' });
  addCable('atem', 'pgm', 'distro', 'in', { label: 'PGM', lengthM: 5 });
  addCable('atem', 'aux', 'aviwest', 'in', { label: 'Stream backup', lengthM: 10 });
  addCable('atem', 'mv', 'mv', 'in', { label: 'Multiview' });
  addCable('distro', 'out1', 'atemTv', 'in', { label: 'PGM to gallery' });
  addCable('distro', 'out2', 'pgm', 'in', { label: 'PGM monitor' });
  addCable('distro', 'out3', 'tv1', 'in', { label: 'RTL feed' });
  addCable('distro', 'out4', 'tv2', 'in', { label: 'Web feed' });
  addCable('distro', 'out5', 'hyperdeck', 'sdiIn', { label: 'Record PGM' });

  // --- Cables: audio -------------------------------------------------------
  addCable('mic1', 'out', 'midas', 'mic1', { label: 'Presenter mic', lengthM: 15 });
  addCable('mic2', 'out', 'midas', 'mic2', { label: 'Host mic', lengthM: 15 });
  addCable('amb', 'out', 'midas', 'amb', { label: 'Ambience' });
  addCable('midas', 'mix', 'atem', 'audioIn', { label: 'MIX L/R', lengthM: 5 });
  addCable('midas', 'mix', 'speakers', 'in', {
    label: 'Venue PA',
    lengthM: 35,
    notes: 'Fed from Midas mix out; PA on stage left.',
  });
  addCable('midas', 'stream', 'vmix', 'audio', { label: 'Stream audio', lengthM: 10 });

  // --- Cables: control and network -----------------------------------------
  addCable('atem', 'control', 'lan', 'atem', { label: 'ATEM network' });
  addCable('aviwest', 'eth', 'lan', 'uplink', { label: 'Cellular uplink' });
  addCable('midas', 'eth', 'lan', 'mixer', { label: 'Mixer control' });
  addCable('vmix', 'eth', 'lan', 'stream', { label: 'Stream PC' });
  addCable('hyperdeck', 'eth', 'lan', 'recorder', { label: 'Recorder control' });
  addCable('atemControl', 'eth', 'lan', 'control', { label: 'Control panel' });
  addCable('lan', 'nas', 'nas', 'eth1', {
    label: 'NAS storage',
    lengthM: 120,
    notes: 'Routed via patch panel and stage trunk.',
  });
  addCable('lan', 'upload', 'upload', 'lan', { label: 'Upload gateway' });
  addCable('upload', 'wan', 'internet', 'wan', { label: 'Internet', lengthM: 10 });

  return diagram;
};
