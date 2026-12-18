export type {
  ConnectionPortDirection,
  ConnectionPortSide,
  ConnectionDeviceKind,
  ConnectionDiagramPort,
  ConnectionDiagramDevice,
  ConnectionDiagramEndpoint,
  ConnectionDiagramCable,
  ConnectionDiagram,
} from './types';
export {
  CONNECTION_PORT_DIRECTIONS,
  CONNECTION_PORT_SIDES,
  CONNECTION_DEVICE_KINDS,
} from './types';
export type { SignalTypeMeta, PortPreset, DeviceKindPreset, DeviceColorLegendEntry } from './catalog';
export {
  SIGNAL_TYPE_META,
  SIGNAL_TYPE_ORDER,
  signalColor,
  CONNECTOR_LABELS,
  CONNECTOR_ORDER,
  PORT_DIRECTION_LABELS,
  PORT_SIDE_LABELS,
  DEVICE_KIND_LABELS,
  DEVICE_KIND_PRESETS,
  newPortFromPreset,
  DEVICE_KIND_COLORS,
  DEVICE_COLOR_PALETTE,
  isDeviceColor,
  deviceColor,
  withAlpha,
  deviceColorLegend,
} from './catalog';
export type { NewDiagramDeviceOptions, NewConnectionCableInput, ConnectionClipboard } from './model';
export {
  DIAGRAM_GRID_SIZE,
  MIN_DEVICE_WIDTH,
  MIN_DEVICE_HEIGHT,
  snapDiagramValue,
  createDiagramPort,
  createDiagramDevice,
  createPortsForKind,
  makePort,
  createConnectionDiagram,
  createConnectionCable,
  suggestedCableProfileId,
  findCableProfile,
  findDiagramById,
  findDevice,
  findPort,
  portsOnSide,
  endpointExists,
  cableReferencesPort,
  cableReferencesDevice,
  removeDeviceFromDiagram,
  removePortFromDiagram,
  cloneConnectionDiagramWithNewIds,
  copyConnectionDevices,
  pasteConnectionClipboard,
  effectiveCableSignal,
} from './model';
export type {
  DiagramPoint,
  PortAnchor,
  DiagramRect,
  DiagramBounds,
  OrthogonalRoute,
} from './geometry';
export {
  ROUTE_CLEARANCE,
  ROUTE_STUB,
  BEND_PENALTY,
  portAnchor,
  resolvePortAnchor,
  deviceCenter,
  polylineLengthUnits,
  straightPolylineLength,
  simplifyOrthogonalPoints,
  polylineMidpoint,
  routeDiagramCables,
  routeBetweenAnchors,
  diagramBounds,
  routePathData,
  lastSegmentDirection,
} from './geometry';
export type { PatchRowEndpoint, ConnectionPatchRow } from './patchList';
export {
  CONNECTIONS_DISCLAIMER,
  DEFAULT_RUN_ADVISORY_M,
  RUN_ADVISORY_M,
  runAdvisoryM,
  buildConnectionPatchRows,
  formatMeters,
  formatSignalLabel,
  patchRowNotes,
} from './patchList';
export { validateConnectionDiagrams, isKnownConnectionDeviceKind } from './validation';
export { CONNECTION_PATCH_CSV_HEADERS, connectionPatchCsv } from './csv';
export { createExampleConnectionDiagram } from './template';
