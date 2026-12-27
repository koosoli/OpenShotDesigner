/**
 * Interactive SVG canvas for a technical connection diagram.
 *
 * Interactions:
 * - Drag a device box to move it; the move is committed once on release as a
 *   command (one undo step), snapped to the diagram grid.
 * - Drag from one port dot to another port to create a cable. A drop within
 *   the port hit radius snaps to the nearest port; dropping elsewhere cancels.
 * - Click a device or cable route to select it. Delete/Backspace removes the
 *   selected cable, or the selected device after confirming any cables that
 *   would cascade with it.
 * - Drag the background to pan; wheel/pinch and the toolbar zoom about the
 *   cursor; Fit frames every device.
 *
 * Cables are routed by the pure domain router (`routeDiagramCables`) on every
 * render of the moved boxes, so routes follow a drag live but never persist.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Grid3X3, Maximize2, Minus, Plus } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import {
  addConnectionCableCommand,
  addConnectionDeviceCommand,
  pasteConnectionDevicesCommand,
  moveConnectionDeviceCommand,
  removeConnectionCableCommand,
  removeConnectionDeviceCommand,
} from '../../domain/commands';
import {
  cableReferencesDevice,
  copyConnectionDevices,
  DEVICE_KIND_PRESETS,
  type ConnectionClipboard,
  type ConnectionDeviceKind,
  deviceColor,
  deviceColorLegend,
  DIAGRAM_GRID_SIZE,
  diagramBounds,
  effectiveCableSignal,
  findDevice,
  findPort,
  lastSegmentDirection,
  portAnchor,
  polylineMidpoint,
  resolvePortAnchor,
  routeDiagramCables,
  routePathData,
  signalColor,
  SIGNAL_TYPE_META,
  SIGNAL_TYPE_ORDER,
  suggestedCableProfileId,
  withAlpha,
  type ConnectionDiagram,
  type ConnectionDiagramEndpoint,
  type DiagramPoint,
} from '../../domain/connections';
import type { ConnectionSelection } from './selection';
import { DeviceQuickSearch } from './DeviceQuickSearch';
import { defaultDeviceLabel, directionLabel, legendLabel, signalLabel } from './labels';
import { DiagramMinimap } from './DiagramMinimap';
import { useLanguage } from '../../i18n/LanguageContext';
import { claimQuickSearchHotkey } from '../../utils/hotkeyClaim';
import { readUiPref, writeUiPref } from '../../utils/uiPrefs';
import { wheelIntent } from '../../utils/wheelIntent';
import {
  fitDiagramView,
  screenToDiagram,
  snapMovePosition,
  zoomViewAt,
  type CanvasView,
} from './view';

/** Survives switching diagrams, so a device can be copied from one sheet into another. */
let connectionClipboard: ConnectionClipboard | null = null;
let pasteCount = 0;

const FALLBACK_SIZE = { width: 640, height: 420 };
const PORT_DRAG_RADIUS = 20;
const FALLBACK_PATTERN_ID = 'conn-grid-pattern';

interface DeviceDragState {
  deviceId: string;
  startPoint: DiagramPoint;
  origin: { x: number; y: number };
  preview: { x: number; y: number };
}

interface PanState {
  startClientX: number;
  startClientY: number;
  origin: CanvasView;
}

interface CableDragState {
  from: ConnectionDiagramEndpoint;
  fromAnchor: DiagramPoint;
  current: DiagramPoint;
  target: ConnectionDiagramEndpoint | null;
}

export interface ConnectionDiagramCanvasProps {
  diagram: ConnectionDiagram;
  selection: ConnectionSelection;
  onSelect: (selection: ConnectionSelection) => void;
  /** Height of the drawing area (px or any CSS length); defaults to 400. */
  height?: number | string;
}

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const capturePointer = (element: Element | null, pointerId: number | undefined): void => {
  if (!element || pointerId === undefined) return;
  try {
    const target = element as Element & { setPointerCapture?: (id: number) => void };
    target.setPointerCapture?.(pointerId);
  } catch {
    // jsdom and some browsers reject capture for synthetic pointers; dragging
    // still works while the pointer stays over the canvas.
  }
};

const releasePointer = (element: Element | null, pointerId: number | undefined): void => {
  if (!element || pointerId === undefined) return;
  try {
    const target = element as Element & { releasePointerCapture?: (id: number) => void };
    target.releasePointerCapture?.(pointerId);
  } catch {
    // Ignore: releasing a pointer that was never captured is harmless.
  }
};

const findNearestPort = (
  diagram: ConnectionDiagram,
  point: DiagramPoint,
  exclude: ConnectionDiagramEndpoint,
  threshold: number,
): ConnectionDiagramEndpoint | null => {
  let best: ConnectionDiagramEndpoint | null = null;
  let bestDistance = threshold;
  for (const device of diagram.devices) {
    for (const port of device.ports) {
      if (device.id === exclude.deviceId && port.id === exclude.portId) continue;
      const anchor = portAnchor(device, port.id);
      if (!anchor) continue;
      const distance = Math.hypot(anchor.x - point.x, anchor.y - point.y);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = { deviceId: device.id, portId: port.id };
      }
    }
  }
  return best;
};

const arrowPoints = (points: ReadonlyArray<DiagramPoint>, size = 9, spread = 4.5): string | null => {
  const tip = points[points.length - 1];
  const direction = lastSegmentDirection(points);
  if (!tip || !direction) return null;
  const backX = tip.x - direction.x * size;
  const backY = tip.y - direction.y * size;
  const perpX = -direction.y * spread;
  const perpY = direction.x * spread;
  return [
    `${tip.x},${tip.y}`,
    `${backX + perpX},${backY + perpY}`,
    `${backX - perpX},${backY - perpY}`,
  ].join(' ');
};

export const ConnectionDiagramCanvas: React.FC<ConnectionDiagramCanvasProps> = ({
  diagram,
  selection,
  onSelect,
  height = 400,
}) => {
  const { t } = useLanguage();
  const { runCommand } = useFloorPlan();
  const { confirm } = useDialogs();
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const patternId = `${FALLBACK_PATTERN_ID}-${diagram.id}`.replace(/[^a-zA-Z0-9_-]/g, '');

  const [size, setSize] = useState(FALLBACK_SIZE);
  const [view, setView] = useState<CanvasView>({ x: 0, y: 0, k: 1 });
  const [showGrid, setShowGrid] = useState(() => readUiPref('connections.grid', ['on', 'off'] as const, 'on') === 'on');
  const [dragDevice, setDragDevice] = useState<DeviceDragState | null>(null);
  const [pan, setPan] = useState<PanState | null>(null);
  const [cableDrag, setCableDrag] = useState<CableDragState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const viewTouchedRef = useRef(false);
  const lastDiagramIdRef = useRef<string | null>(null);

  // --- Viewport & fit --------------------------------------------------------

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const bounds = useMemo(() => diagramBounds(diagram.devices, 40), [diagram.devices]);

  useEffect(() => {
    const idChanged = lastDiagramIdRef.current !== diagram.id;
    if (idChanged) {
      lastDiagramIdRef.current = diagram.id;
      viewTouchedRef.current = false;
      setDragDevice(null);
      setPan(null);
      setCableDrag(null);
      setError(null);
    }
    if (idChanged || !viewTouchedRef.current) {
      setView(fitDiagramView(bounds, size.width, size.height));
    }
  }, [diagram.id, bounds, size.width, size.height]);

  const markViewTouched = () => {
    viewTouchedRef.current = true;
  };

  const fitView = useCallback(() => {
    viewTouchedRef.current = false;
    setView(fitDiagramView(bounds, size.width, size.height));
  }, [bounds, size.width, size.height]);

  const zoomBy = (factor: number) => {
    markViewTouched();
    setView((previous) => zoomViewAt(previous, size.width / 2, size.height / 2, factor));
  };

  // Native non-passive wheel listener so zooming can preventDefault.
  useEffect(() => {
    const element = svgRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const intent = wheelIntent(event);
      markViewTouched();
      if (intent.kind === 'zoom') {
        const sx = event.clientX - rect.left;
        const sy = event.clientY - rect.top;
        setView((previous) => zoomViewAt(previous, sx, sy, intent.factor));
      } else {
        setView((previous) => ({ ...previous, x: previous.x - intent.dx, y: previous.y - intent.dy }));
      }
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  const toggleGrid = () => {
    setShowGrid((previous) => {
      const next = !previous;
      writeUiPref('connections.grid', next ? 'on' : 'off');
      return next;
    });
  };

  // --- Display diagram (live device preview) ---------------------------------

  const displayDiagram = useMemo<ConnectionDiagram>(() => {
    if (!dragDevice) return diagram;
    const { deviceId, preview } = dragDevice;
    return {
      ...diagram,
      devices: diagram.devices.map((device) =>
        device.id === deviceId ? { ...device, x: preview.x, y: preview.y } : device,
      ),
    };
  }, [diagram, dragDevice]);

  const routes = useMemo(() => routeDiagramCables(displayDiagram), [displayDiagram]);
  const deviceLegend = useMemo(() => deviceColorLegend(diagram.devices), [diagram.devices]);
  const usedSignals = useMemo(() => {
    const used = new Set<string>();
    for (const cable of diagram.cables) used.add(effectiveCableSignal(diagram, cable));
    return SIGNAL_TYPE_ORDER.filter((signal) => used.has(signal));
  }, [diagram]);

  // --- Coordinate helpers ----------------------------------------------------

  const toDiagramPoint = (clientX: number, clientY: number): DiagramPoint => {
    const rect = svgRef.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
    return screenToDiagram(view, clientX - rect.left, clientY - rect.top);
  };

  // --- Deletion --------------------------------------------------------------

  const deleteDevice = useCallback(
    async (deviceId: string) => {
      const device = findDevice(diagram, deviceId);
      if (!device) return;
      const attached = diagram.cables.filter((cable) => cableReferencesDevice(cable, deviceId)).length;
      if (attached > 0) {
        const approved = await confirm({
          title: t('conn.deleteNamed', { label: device.label }),
          message: t(attached === 1 ? 'conn.deleteDeviceMessageOne' : 'conn.deleteDeviceMessageMany', { count: attached }),
          confirmLabel: t('conn.deleteDevice'),
          danger: true,
        });
        if (!approved) return;
      }
      try {
        runCommand(removeConnectionDeviceCommand, { diagramId: diagram.id, deviceId });
        setError(null);
        onSelect(null);
      } catch (caught) {
        setError(messageOf(caught));
      }
    },
    [confirm, diagram, onSelect, runCommand, t],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      if (!selection || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      event.preventDefault();
      if (selection.type === 'cable') {
        try {
          runCommand(removeConnectionCableCommand, { diagramId: diagram.id, cableId: selection.id });
          setError(null);
          onSelect(null);
        } catch (caught) {
          setError(messageOf(caught));
        }
      } else {
        void deleteDevice(selection.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteDevice, diagram.id, onSelect, runCommand, selection]);

  // --- Copy / paste / search hotkeys ----------------------------------------

  const addDeviceAtViewCenter = (kind: ConnectionDeviceKind) => {
    const preset = DEVICE_KIND_PRESETS[kind];
    const centre = screenToDiagram(view, size.width / 2, size.height / 2);
    try {
      const result = runCommand(addConnectionDeviceCommand, {
        diagramId: diagram.id, kind,
        options: { x: centre.x - preset.width / 2, y: centre.y - preset.height / 2, label: defaultDeviceLabel(t, kind, diagram.devices.length + 1) },
      });
      setError(null);
      if (typeof result.entityId === 'string') onSelect({ type: 'device', id: result.entityId });
    } catch (caught) {
      setError(messageOf(caught));
    }
  };

  const pasteClipboard = useCallback(() => {
    if (!connectionClipboard) return;
    pasteCount += 1;
    const step = DIAGRAM_GRID_SIZE * 2 * pasteCount;
    try {
      const result = runCommand(pasteConnectionDevicesCommand, {
        diagramId: diagram.id, clipboard: connectionClipboard, offset: { x: step, y: step },
      });
      setError(null);
      if (typeof result.entityId === 'string') onSelect({ type: 'device', id: result.entityId });
    } catch (caught) {
      setError(messageOf(caught));
    }
  }, [diagram.id, onSelect, runCommand]);

  const copySelection = useCallback((): boolean => {
    if (selection?.type !== 'device') return false;
    const copied = copyConnectionDevices(diagram, [selection.id]);
    if (!copied) return false;
    connectionClipboard = copied;
    pasteCount = 0;
    return true;
  }, [diagram, selection]);

  useEffect(() => {
    const release = claimQuickSearchHotkey();
    return release;
  }, []);

  useEffect(() => {
    const typing = (target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      const tag = element?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!element?.isContentEditable;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      // Keys belong to the floor plan when the user last worked there.
      const focused = document.activeElement;
      if (focused instanceof Element && focused.closest('#floor-plan-region')) return;
      if (event.shiftKey && event.code === 'Space' && !event.ctrlKey && !event.metaKey) {
        if (searchOpen && typing(event.target)) return; // a space typed into the search box
        event.preventDefault();
        event.stopPropagation();
        setSearchOpen(true);
        return;
      }
      if (typing(event.target) || event.defaultPrevented) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (event.repeat && key !== 'x') return;
      const handled = (run: () => void) => { event.preventDefault(); event.stopPropagation(); run(); };
      if (key === 'c' && copySelection()) handled(() => undefined);
      else if (key === 'v' && connectionClipboard) handled(pasteClipboard);
      else if (key === 'd' && copySelection()) handled(pasteClipboard);
      else if (key === 'x' && selection?.type === 'device' && copySelection()) handled(() => void deleteDevice(selection.id));
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [copySelection, deleteDevice, pasteClipboard, searchOpen, selection]);

  // --- Pointer interactions --------------------------------------------------

  const onBackgroundPointerDown = (event: React.PointerEvent<SVGRectElement>) => {
    if (event.button !== 0 && event.button !== 1) return;
    event.preventDefault();
    setPan({ startClientX: event.clientX, startClientY: event.clientY, origin: view });
    capturePointer(svgRef.current, event.pointerId);
  };

  const onDevicePointerDown = (
    event: React.PointerEvent<SVGGElement>,
    deviceId: string,
  ) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const device = findDevice(displayDiagram, deviceId);
    if (!device) return;
    setError(null);
    markViewTouched();
    onSelect({ type: 'device', id: deviceId });
    const point = toDiagramPoint(event.clientX, event.clientY);
    setDragDevice({
      deviceId,
      startPoint: point,
      origin: { x: device.x, y: device.y },
      preview: { x: device.x, y: device.y },
    });
    capturePointer(svgRef.current, event.pointerId);
  };

  const onPortPointerDown = (
    event: React.PointerEvent<SVGGElement>,
    deviceId: string,
    portId: string,
  ) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const device = findDevice(diagram, deviceId);
    const start = device ? portAnchor(device, portId) : null;
    if (!start) return;
    setError(null);
    setCableDrag({
      from: { deviceId, portId },
      fromAnchor: start,
      current: start,
      target: null,
    });
    capturePointer(svgRef.current, event.pointerId);
  };

  const onCablePointerDown = (event: React.PointerEvent<SVGPathElement>, cableId: string) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    setError(null);
    onSelect({ type: 'cable', id: cableId });
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (pan) {
      const dx = event.clientX - pan.startClientX;
      const dy = event.clientY - pan.startClientY;
      if (dx !== 0 || dy !== 0) markViewTouched();
      setView({ ...pan.origin, x: pan.origin.x + dx, y: pan.origin.y + dy });
      return;
    }
    if (dragDevice) {
      const point = toDiagramPoint(event.clientX, event.clientY);
      const preview = snapMovePosition(
        dragDevice.origin.x + (point.x - dragDevice.startPoint.x),
        dragDevice.origin.y + (point.y - dragDevice.startPoint.y),
      );
      if (preview.x !== dragDevice.preview.x || preview.y !== dragDevice.preview.y) {
        setDragDevice({ ...dragDevice, preview });
      }
      return;
    }
    if (cableDrag) {
      const point = toDiagramPoint(event.clientX, event.clientY);
      const threshold = Math.max(PORT_DRAG_RADIUS, 16 / Math.max(view.k, 0.35));
      const target = findNearestPort(diagram, point, cableDrag.from, threshold);
      setCableDrag({ ...cableDrag, current: point, target });
    }
  };

  const finishPointer = (event: React.PointerEvent<SVGSVGElement>, cancelled: boolean) => {
    if (pan) {
      const moved = Math.hypot(event.clientX - pan.startClientX, event.clientY - pan.startClientY) > 3;
      setPan(null);
      releasePointer(svgRef.current, event.pointerId);
      if (!moved && !cancelled) onSelect(null);
      return;
    }
    if (dragDevice) {
      const state = dragDevice;
      setDragDevice(null);
      releasePointer(svgRef.current, event.pointerId);
      if (cancelled) return;
      if (state.preview.x !== state.origin.x || state.preview.y !== state.origin.y) {
        try {
          runCommand(moveConnectionDeviceCommand, {
            diagramId: diagram.id,
            deviceId: state.deviceId,
            x: state.preview.x,
            y: state.preview.y,
          });
          setError(null);
        } catch (caught) {
          setError(messageOf(caught));
        }
      }
      return;
    }
    if (cableDrag) {
      const state = cableDrag;
      setCableDrag(null);
      releasePointer(svgRef.current, event.pointerId);
      if (cancelled || !state.target) return;
      const fromDevice = findDevice(diagram, state.from.deviceId);
      const fromPort = findPort(fromDevice, state.from.portId);
      const profileId = fromPort ? suggestedCableProfileId(fromPort.signalType) : undefined;
      try {
        const result = runCommand(addConnectionCableCommand, {
          diagramId: diagram.id,
          from: state.from,
          to: state.target,
          ...(profileId ? { cableProfileId: profileId } : {}),
        });
        setError(null);
        if (typeof result.entityId === 'string') onSelect({ type: 'cable', id: result.entityId });
      } catch (caught) {
        setError(messageOf(caught));
      }
    }
  };

  // --- Render helpers --------------------------------------------------------

  const textScale = 1 / Math.min(1.8, Math.max(0.55, view.k));
  const showPortLabels = view.k >= 0.45;
  const showCableLabels = view.k >= 0.68;
  const portRadius = 5.2 / Math.max(view.k, 0.55);
  const selectedDeviceId = selection?.type === 'device' ? selection.id : null;
  const selectedCableId = selection?.type === 'cable' ? selection.id : null;
  const dragSignal = cableDrag
    ? findPort(findDevice(diagram, cableDrag.from.deviceId), cableDrag.from.portId)?.signalType ?? null
    : null;
  const focusActive = !!selection && !cableDrag;

  const visibleX = -view.x / view.k;
  const visibleY = -view.y / view.k;
  const visibleW = size.width / view.k;
  const visibleH = size.height / view.k;

  return (
    <div className="flex flex-col gap-2 min-w-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={fitView}
          title={t('conn.fitDiagramTitle')}
          aria-label={t('conn.fitDiagram')}
          className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-line text-xs font-semibold text-ink-soft hover:bg-surface-hover"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          {t('conn.fit')}
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1 / 1.25)}
          title={t('conn.zoomOut')}
          aria-label={t('conn.zoomOut')}
          className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-line text-ink-soft hover:bg-surface-hover"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="text-[11px] font-mono text-ink-muted tabular-nums w-10 text-center" aria-live="polite">
          {Math.round(view.k * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.25)}
          title={t('conn.zoomIn')}
          aria-label={t('conn.zoomIn')}
          className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-line text-ink-soft hover:bg-surface-hover"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={toggleGrid}
          aria-pressed={showGrid}
          title={showGrid ? t('conn.hideGrid') : t('conn.showGrid')}
          aria-label={showGrid ? t('conn.hideGrid') : t('conn.showGrid')}
          className={`h-8 px-2 inline-flex items-center gap-1 rounded-md border text-xs font-semibold transition-colors ${
            showGrid
              ? 'border-accent bg-accent-soft text-accent-ink'
              : 'border-line text-ink-soft hover:bg-surface-hover'
          }`}
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          {t('conn.grid')}
        </button>
        <span className="text-[10px] text-ink-muted ml-auto hidden sm:inline">
          {t('conn.canvasHint')}
        </span>
      </div>

      {/* Canvas viewport */}
      <div
        ref={wrapRef}
        className="relative w-full rounded-xl border border-line overflow-hidden bg-surface-sunken select-none"
        style={{ height }}
      >
        <svg
          ref={svgRef}
          width="100%"
          height="100%"
          viewBox={`0 0 ${size.width} ${size.height}`}
          role="img"
          aria-label={t('conn.diagramAria', { name: diagram.name, devices: diagram.devices.length, cables: diagram.cables.length })}
          className="block touch-none"
          style={{ touchAction: 'none' }}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => finishPointer(event, false)}
          onPointerCancel={(event) => finishPointer(event, true)}
        >
          <defs>
            <pattern
              id={patternId}
              width={DIAGRAM_GRID_SIZE * 5}
              height={DIAGRAM_GRID_SIZE * 5}
              patternUnits="userSpaceOnUse"
            >
              {[1, 2, 3, 4].map((step) => (
                <React.Fragment key={step}>
                  <line
                    x1={step * DIAGRAM_GRID_SIZE}
                    y1={0}
                    x2={step * DIAGRAM_GRID_SIZE}
                    y2={DIAGRAM_GRID_SIZE * 5}
                    stroke="var(--osd-line)"
                    strokeWidth={0.6}
                    opacity={0.55}
                  />
                  <line
                    x1={0}
                    y1={step * DIAGRAM_GRID_SIZE}
                    x2={DIAGRAM_GRID_SIZE * 5}
                    y2={step * DIAGRAM_GRID_SIZE}
                    stroke="var(--osd-line)"
                    strokeWidth={0.6}
                    opacity={0.55}
                  />
                </React.Fragment>
              ))}
              <line
                x1={0}
                y1={0}
                x2={DIAGRAM_GRID_SIZE * 5}
                y2={0}
                stroke="var(--osd-line-strong)"
                strokeWidth={0.9}
                opacity={0.5}
              />
              <line
                x1={0}
                y1={0}
                x2={0}
                y2={DIAGRAM_GRID_SIZE * 5}
                stroke="var(--osd-line-strong)"
                strokeWidth={0.9}
                opacity={0.5}
              />
            </pattern>
          </defs>

          {/* Background: click to deselect, drag to pan. */}
          <rect
            data-canvas-bg="true"
            x={0}
            y={0}
            width={size.width}
            height={size.height}
            fill="var(--osd-surface-sunken)"
            onPointerDown={onBackgroundPointerDown}
            className="cursor-grab active:cursor-grabbing"
          />

          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {showGrid && (
              <rect
                x={visibleX}
                y={visibleY}
                width={visibleW}
                height={visibleH}
                fill={`url(#${patternId})`}
                pointerEvents="none"
              />
            )}

            {/* Cable routes under the device boxes. */}
            {displayDiagram.cables.map((cable) => {
              const route = routes.get(cable.id);
              if (!route || route.points.length < 2) return null;
              const color = signalColor(effectiveCableSignal(displayDiagram, cable));
              const selected = cable.id === selectedCableId;
              const related = selectedDeviceId ? cableReferencesDevice(cable, selectedDeviceId) : selected;
              const faded = focusActive && !related;
              const pathData = routePathData(route.points);
              const arrow = arrowPoints(route.points);
              const explicitLabel = cable.label?.trim();
              const showLabel = !!explicitLabel && (selected || showCableLabels);
              const midpoint = showLabel ? polylineMidpoint(route.points) : null;
              const labelWidth = explicitLabel ? Math.max(26, explicitLabel.length * 6.2 + 12) : 0;
              return (
                <g key={cable.id}>
                  <path
                    d={pathData}
                    fill="none"
                    stroke={color}
                    strokeWidth={selected || (related && focusActive) ? 3.6 : 2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={route.fallback ? '7 4' : undefined}
                    opacity={faded ? 0.18 : route.fallback ? 0.8 : 0.96}
                    pointerEvents="none"
                  />
                  {arrow && (
                    <polygon points={arrow} fill={color} stroke={color} strokeWidth={1.2} pointerEvents="none" />
                  )}
                  {midpoint && explicitLabel && (
                    <g
                      transform={`translate(${midpoint.x} ${midpoint.y}) scale(${textScale})`}
                      pointerEvents="none"
                    >
                      <rect
                        x={-labelWidth / 2}
                        y={-9}
                        width={labelWidth}
                        height={17}
                        rx={4}
                        fill="var(--osd-surface)"
                        stroke={color}
                        strokeWidth={selected ? 1.6 : 0.9}
                        opacity={0.94}
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={600}
                        fill="var(--osd-ink)"
                      >
                        {explicitLabel}
                      </text>
                    </g>
                  )}
                  {/* Wide invisible hit stroke for mouse and touch selection. */}
                  <path
                    d={pathData}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={16}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    className="cursor-pointer"
                    data-cable-id={cable.id}
                    onPointerDown={(event) => onCablePointerDown(event, cable.id)}
                  >
                    <title>{explicitLabel || t('conn.cableTitle', { id: cable.id })}</title>
                  </path>
                </g>
              );
            })}

            {/* Devices with port dots. */}
            {displayDiagram.devices.map((device) => {
              const selected = device.id === selectedDeviceId;
              return (
                <g
                  key={device.id}
                  data-device-id={device.id}
                  className="cursor-move"
                  onPointerDown={(event) => onDevicePointerDown(event, device.id)}
                >
                  <title>{device.label}{device.subtitle ? ` - ${device.subtitle}` : ''}</title>
                  <rect
                    x={device.x}
                    y={device.y}
                    width={device.width}
                    height={device.height}
                    rx={9}
                    fill="var(--osd-surface)"
                    stroke={selected ? 'var(--osd-accent)' : withAlpha(deviceColor(device), 0.85)}
                    strokeWidth={selected ? 2.6 : 1.6}
                  />
                  <rect
                    x={device.x}
                    y={device.y}
                    width={device.width}
                    height={device.height}
                    rx={9}
                    fill={withAlpha(deviceColor(device), 0.14)}
                    pointerEvents="none"
                  />
                  <rect
                    x={device.x + 1}
                    y={device.y + 1}
                    width={device.width - 2}
                    height={6}
                    rx={3}
                    fill={deviceColor(device)}
                    pointerEvents="none"
                  />
                  {selected && (
                    <rect
                      x={device.x - 3}
                      y={device.y - 3}
                      width={device.width + 6}
                      height={device.height + 6}
                      rx={11}
                      fill="none"
                      stroke="var(--osd-accent)"
                      strokeOpacity={0.35}
                      strokeWidth={1.2}
                      pointerEvents="none"
                    />
                  )}
                  {/* Labels stay readable at overview zoom via inverse scaling. */}
                  <g
                    transform={`translate(${device.x + device.width / 2} ${device.y + device.height / 2}) scale(${textScale})`}
                    pointerEvents="none"
                  >
                    <text
                      x={0}
                      y={device.subtitle ? -2 : 4}
                      textAnchor="middle"
                      fontSize={14.5}
                      fontWeight={700}
                      fill="var(--osd-ink)"
                      style={{ letterSpacing: '0.2px' }}
                    >
                      {device.label}
                    </text>
                    {device.subtitle && (
                      <text
                        x={0}
                        y={13}
                        textAnchor="middle"
                        fontSize={9.5}
                        fill="var(--osd-ink-muted)"
                      >
                        {device.subtitle.length > 28 ? `${device.subtitle.slice(0, 27)}...` : device.subtitle}
                      </text>
                    )}
                  </g>

                  {device.ports.map((port) => {
                    const anchor = portAnchor(device, port.id);
                    if (!anchor) return null;
                    const highlighted =
                      (cableDrag?.from.deviceId === device.id && cableDrag?.from.portId === port.id) ||
                      (cableDrag?.target?.deviceId === device.id && cableDrag?.target?.portId === port.id);
                    const color = signalColor(port.signalType);
                    const mismatch = !!dragSignal && !highlighted && port.signalType !== dragSignal;
                    const labelOffset =
                      port.side === 'right'
                        ? { x: portRadius + 4, y: 3, textAnchor: 'start' as const }
                        : port.side === 'left'
                          ? { x: -(portRadius + 4), y: 3, textAnchor: 'end' as const }
                          : port.side === 'top'
                            ? { x: 0, y: -(portRadius + 4), textAnchor: 'middle' as const }
                            : { x: 0, y: portRadius + 11, textAnchor: 'middle' as const };
                    return (
                      <g
                        key={port.id}
                        data-port-id={port.id}
                        data-device-port={`${device.id}:${port.id}`}
                        className="cursor-crosshair"
                        opacity={mismatch ? 0.25 : 1}
                        onPointerDown={(event) => onPortPointerDown(event, device.id, port.id)}
                      >
                        <title>
                          {`${port.name} - ${signalLabel(t, port.signalType)} (${directionLabel(t, port.direction)})`}
                        </title>
                        <circle cx={anchor.x} cy={anchor.y} r={portRadius + 7} fill="transparent" />
                        {highlighted && (
                          <circle
                            cx={anchor.x}
                            cy={anchor.y}
                            r={portRadius + 4}
                            fill="none"
                            stroke="var(--osd-accent)"
                            strokeWidth={2}
                          />
                        )}
                        <circle
                          cx={anchor.x}
                          cy={anchor.y}
                          r={portRadius}
                          fill={color}
                          stroke="var(--osd-surface)"
                          strokeWidth={1.4}
                        />
                        {showPortLabels && (
                          <text
                            x={anchor.x + labelOffset.x}
                            y={anchor.y + labelOffset.y}
                            textAnchor={labelOffset.textAnchor}
                            fontSize={8.4}
                            fill="var(--osd-ink-soft)"
                            stroke="var(--osd-surface)"
                            strokeWidth={2.4}
                            paintOrder="stroke"
                            pointerEvents="none"
                          >
                            {port.name}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Cable being dragged from a port. */}
            {cableDrag && (() => {
              const fromDevice = findDevice(diagram, cableDrag.from.deviceId);
              const fromPort = findPort(fromDevice, cableDrag.from.portId);
              const end = cableDrag.target
                ? resolvePortAnchor(diagram, cableDrag.target)
                : cableDrag.current;
              if (!end) return null;
              const color = signalColor(
                (cableDrag.target && findPort(findDevice(diagram, cableDrag.target.deviceId), cableDrag.target.portId)?.signalType) ||
                  fromPort?.signalType ||
                  'OTHER',
              );
              const dashed = `M ${cableDrag.fromAnchor.x} ${cableDrag.fromAnchor.y} L ${end.x} ${end.y}`;
              const arrow = arrowPoints([cableDrag.fromAnchor, end], 8, 4);
              return (
                <g pointerEvents="none">
                  <path
                    d={dashed}
                    fill="none"
                    stroke={color}
                    strokeWidth={2.2}
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                  />
                  {arrow && <polygon points={arrow} fill={color} />}
                  <circle cx={end.x} cy={end.y} r={4 / Math.max(view.k, 0.6)} fill={color} />
                </g>
              );
            })()}
          </g>
        </svg>

        {diagram.devices.length > 0 && (
          <DiagramMinimap
            diagram={displayDiagram}
            bounds={bounds}
            view={view}
            size={size}
            onView={(next) => { markViewTouched(); setView(next); }}
          />
        )}

        {searchOpen && (
          <DeviceQuickSearch onAdd={addDeviceAtViewCenter} onClose={() => setSearchOpen(false)} />
        )}

        {error && (
          <div
            role="alert"
            className="absolute left-2 right-2 top-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/90 px-2.5 py-1.5 text-[11px] text-red-700 dark:text-red-200 shadow-sm"
          >
            {error}
          </div>
        )}

        {diagram.devices.length === 0 && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-4 text-center">
            <p className="text-xs text-ink-muted max-w-[260px] leading-relaxed">
              {t('conn.emptyDiagram')}
            </p>
          </div>
        )}
      </div>

      {deviceLegend.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap text-[10px] text-ink-muted" aria-label={t('conn.deviceColours')}>
          <span className="font-semibold uppercase tracking-wider">{t('conn.devices')}</span>
          {deviceLegend.map((entry) => (
            <span key={entry.color} className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: entry.color }}
              />
              {legendLabel(t, entry.label)}
            </span>
          ))}
        </div>
      )}

      {/* Legend for the signals actually present on the diagram. */}
      <div className="flex items-center gap-2 flex-wrap text-[10px] text-ink-muted">
        {usedSignals.length === 0 ? (
          <span>{t('conn.noCablesLegend')}</span>
        ) : (
          usedSignals.map((signal) => (
            <span key={signal} className="inline-flex items-center gap-1" title={signalLabel(t, signal)}>
              <span
                aria-hidden="true"
                className="inline-block w-3 h-1.5 rounded-sm"
                style={{ backgroundColor: signalColor(signal) }}
              />
              {SIGNAL_TYPE_META[signal].short}
            </span>
          ))
        )}
        <span className="ml-auto hidden md:inline">
          {showGrid ? t('conn.gridUnits', { size: DIAGRAM_GRID_SIZE }) : t('conn.gridHidden')}
        </span>
      </div>
    </div>
  );
};
