import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Columns2, Grid2x2, Maximize, Maximize2, Minimize, Minimize2, Square } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { posePlanElements } from '../../domain/plan/poseAtBeat';
import { buildAssetPreview } from '../../domain/plan/assetPreview';
import { buildWallPreview } from '../../domain/plan/wallPreview';
import { CanvasQuickControls } from './CanvasQuickControls';
import { SplitCanvasArea } from './SplitCanvasArea';
import { useConstructCadFrame } from './useConstructCadFrame';
import { zoomSceneView } from '../../domain/plan/sceneViewGesture';
import { Scene3DCanvas } from './Scene3DCanvas';
import { sceneOrbitPose } from '../../domain/plan/scenePreviewMesh';
import { SceneLightingControls } from './SceneLightingControls';
import { useSceneView } from './useSceneView';
import { readSceneView, updateSceneView } from '../../utils/sceneViewSession';
import { useLanguage } from '../../i18n/LanguageContext';
import { ViewfinderScene } from '../viewfinder/ViewfinderScene';
import { START_SLOT } from '../../utils/storyboardFrames';
import type { CameraElement } from '../../types';
import { ASPECT_RATIOS, CAMERA_HEIGHTS } from '../../constants/presets';
import { calculateFovAngle } from '../../utils/geometry';
import { getViewfinderPose, getViewfinderTilt, MAX_CAMERA_TILT_DEG } from '../../domain/camera/viewfinderScene';
const NO_SOLIDS: ReturnType<typeof buildAssetPreview> = [];

/** Nearest solid whose bounding box the ray hits, or null. */
function pickSolid(solids: ReturnType<typeof buildAssetPreview>, eye: readonly number[], dir: readonly number[], excludeId?: string): string | null {
  let best: { id: string; t: number } | null = null;
  for (const solid of solids) {
    if (solid.wallId === excludeId || !solid.corners.length) continue;
    let tMin = -Infinity, tMax = Infinity, hit = true;
    for (let axis = 0; axis < 3; axis++) {
      const key = (['x', 'y', 'z'] as const)[axis];
      const lo = Math.min(...solid.corners.map((c) => c[key]));
      const hi = Math.max(...solid.corners.map((c) => c[key]));
      if (Math.abs(dir[axis]) < 1e-9) {
        if (eye[axis] < lo || eye[axis] > hi) { hit = false; break; }
      } else {
        let t1 = (lo - eye[axis]) / dir[axis];
        let t2 = (hi - eye[axis]) / dir[axis];
        if (t1 > t2) [t1, t2] = [t2, t1];
        tMin = Math.max(tMin, t1); tMax = Math.min(tMax, t2);
        if (tMin > tMax) { hit = false; break; }
      }
    }
    if (hit && tMax > 0 && (!best || tMin < best.t)) best = { id: solid.wallId, t: tMin };
  }
  return best?.id ?? null;
}

function LiveWallView({ size, viewSuffix = '', preset }: { size?: number; viewSuffix?: string; preset?: { angle: number; tilt: number } }) {
  const { t } = useLanguage();
  const { activeSetup, project, selectedElementIds, selectElement, clearSelection, updateElement, commitCurrentState, playback } = useFloorPlan();
  const viewKey = project.id + ':' + activeSetup.id + viewSuffix;
  const view = useSceneView(viewKey);
  const { angle, tilt, zoom } = view;
  const setAngle = (fn: (value: number) => number) => updateSceneView(viewKey, { angle: fn(readSceneView(viewKey).angle) });
  const setTilt = (fn: (value: number) => number) => updateSceneView(viewKey, { tilt: fn(readSceneView(viewKey).tilt) });
  const [viewportSize, setViewportSize] = useState({ width: 640, height: 640 });
  const pan = { x: view.panX * viewportSize.width, y: view.panY * viewportSize.height };
  const [orbiting, setOrbiting] = useState(false);
  const [viewportPixels, setViewportPixels] = useState(1280);
  const viewport = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const presetKey = preset ? `${preset.angle}:${preset.tilt}` : '';
  useEffect(() => {
    if (preset) updateSceneView(viewKey, { angle: preset.angle, tilt: preset.tilt, zoom: 1, panX: 0, panY: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply only when the preset identity changes
  }, [presetKey, viewKey]);
  useEffect(() => {
    if (!fullscreen) return;
    const exit = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', exit);
    return () => window.removeEventListener('keydown', exit);
  }, [fullscreen]);
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setViewportSize({ width: Math.max(1, width), height: Math.max(1, height) });
      setViewportPixels(Math.max(640, Math.min(2048, Math.ceil(Math.min(width, height) * window.devicePixelRatio * Math.max(1, zoom)))));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [zoom]);
  const drag = useRef<{ id: number; x: number; y: number; startX: number; startY: number; orbit: boolean; button: number } | null>(null);
  // Fingers on the view: one orbits, two pinch to zoom and move together to pan.
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const fromCentre = (clientX: number, clientY: number) => {
    const rect = viewport.current!.getBoundingClientRect();
    return { x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 };
  };
  const pinch = () => {
    const [a, b] = [...touches.current.values()];
    return { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, spread: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  const zoomAt = (factor: number, from: { x: number; y: number }, to = from) =>
    updateSceneView(viewKey, zoomSceneView(readSceneView(viewKey), factor, from, to, viewportSize));
  // A native listener: React's wheel handler is passive, so a trackpad pinch would zoom the page.
  const onWheelRef = useRef<(event: WheelEvent) => void>(() => {});
  onWheelRef.current = (event) => {
    event.preventDefault();
    const element = viewport.current!;
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1);
    // Trackpad pinches arrive as Ctrl+wheel with much smaller steps.
    zoomAt(Math.exp(-delta * (event.ctrlKey ? .01 : .0025)), fromCentre(event.clientX, event.clientY));
  };
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => onWheelRef.current(event);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, []);
  const { layers, gridSettings } = activeSetup;
  const elements = useMemo(
    () => posePlanElements(activeSetup.elements, activeSetup.groups, playback.currentBeat),
    [activeSetup.elements, activeSetup.groups, playback.currentBeat],
  );
  const posedSetup = useMemo(
    () => elements === activeSetup.elements ? activeSetup : { ...activeSetup, elements },
    [activeSetup, elements],
  );
  // Only the development-time CAD renderer reads these; the WebGL view builds its own.
  const solids = useMemo(() => !import.meta.env.DEV ? NO_SOLIDS : [
    ...buildWallPreview(elements, layers, gridSettings, true),
    ...buildAssetPreview(elements, layers, gridSettings, { lightTiltDeg: view.lightTilt, personDetail: 'low' }),
  ], [elements, layers, gridSettings, view.lightTilt]);
  const pickSolids = useMemo(() => [
    ...buildWallPreview(elements, layers, gridSettings, true),
    ...buildAssetPreview(elements, layers, gridSettings, { personDetail: 'low' }),
  ], [elements, layers, gridSettings]);
  const nativeFrame = useConstructCadFrame(view.lighting || playback.isPlaying ? NO_SOLIDS : solids, angle, tilt, orbiting, viewportPixels);
  const nativeCanvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (nativeFrame) nativeCanvas.current?.getContext('2d')?.putImageData(nativeFrame, 0, 0);
  }, [nativeFrame]);
  const hasNativeFrame = Boolean(nativeFrame);
  // The optional CAD renderer draws the unlit view while it is available; otherwise,
  // and always on the published app, the WebGL renderer does.
  const webgl = view.lighting || !hasNativeFrame;

  return (
    <section aria-label={t('canvasShot.live3dView')}
      className={`flex min-h-0 min-w-0 flex-col bg-slate-950 text-slate-100 ${size === undefined ? 'h-full w-full' : 'shrink-0'} ${fullscreen ? 'fixed inset-0 z-[100]' : ''}`}
      style={fullscreen || size === undefined ? undefined : { flexBasis: `${size}%` }}>
      <div className="hidden">
        <span className="font-semibold">{nativeFrame ? t('canvasShot.live3dConstructCad') : t('canvasShot.live3dScene')}</span>
        <label className="flex items-center gap-2">
          {t('canvasShot.rotate')}
          <input type="range" min={0} max={360} value={angle} onChange={(event) => updateSceneView(viewKey, { angle: event.currentTarget.valueAsNumber })} className="w-24 accent-sky-400" />
        </label>
        <button type="button" aria-label={fullscreen ? t('canvasShot.exitFullscreen') : t('canvasShot.fullscreenLive3d')}
          aria-pressed={fullscreen} onClick={() => setFullscreen(value => !value)}
          className="rounded p-1.5 hover:bg-slate-700">
          {fullscreen ? <Minimize className="size-4" aria-hidden="true" /> : <Maximize className="size-4" aria-hidden="true" />}
        </button>
      </div>
      <div
        ref={viewport}
        className="relative min-h-0 w-full flex-1 overflow-hidden overscroll-contain touch-none select-none cursor-grab active:cursor-grabbing"
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') {
            touches.current.set(event.pointerId, fromCentre(event.clientX, event.clientY));
            if (touches.current.size === 2) {
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = null;
              setOrbiting(true);
              return;
            }
          }
          if (!elements.length || touches.current.size > 1 || drag.current || ![0, 1, 2].includes(event.button)) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {
            id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, button: event.button,
            orbit: event.button === 0,
          };
          setOrbiting(drag.current!.orbit);
        }}
        onPointerMove={(event) => {
          if (touches.current.has(event.pointerId) && touches.current.size === 2) {
            const before = pinch();
            touches.current.set(event.pointerId, fromCentre(event.clientX, event.clientY));
            const after = pinch();
            zoomAt(after.spread / before.spread, before.middle, after.middle);
            return;
          }
          const previous = drag.current;
          if (!previous || previous.id !== event.pointerId) return;
          const dx = event.clientX - previous.x;
          const dy = event.clientY - previous.y;
          // ConstructCAD view3d.rs: primary or Shift+middle rotates, other
          // mouse buttons pan. The orthographic preview uses a floor-up tilt.
          if (previous.button === 2) {
            zoomAt(Math.exp(-dy * .01), { x: 0, y: 0 });
          } else if (previous.orbit) {
            setAngle((value) => ((value + dx * .4) % 360 + 360) % 360);
            setTilt((value) => Math.max(5, Math.min(89, value + dy * .4)));
          } else {
            const current = readSceneView(viewKey);
            updateSceneView(viewKey, { panX: current.panX + dx / viewportSize.width, panY: current.panY + dy / viewportSize.height });
          }
          drag.current = { ...previous, x: event.clientX, y: event.clientY };
        }}
        onLostPointerCapture={(event) => {
          if (drag.current?.id === event.pointerId) {
            drag.current = null;
            setOrbiting(false);
          }
        }}
        onPointerUp={(event) => {
          if (touches.current.delete(event.pointerId) && touches.current.size === 1) setOrbiting(false);
          if (drag.current?.id !== event.pointerId) return;
          const press = drag.current;
          drag.current = null;
          // A click (not an orbit drag) picks the scene element under it.
          if (press.button === 0 && Math.hypot(event.clientX - press.startX, event.clientY - press.startY) < 5) {
            const rect = viewport.current!.getBoundingClientRect();
            const aspect = rect.width / rect.height;
            const pose = sceneOrbitPose(pickSolids, view, aspect);
            const span = pose.orthographicSpan || 1;
            const ndcX = (event.clientX - rect.left) / rect.width * 2 - 1;
            const ndcY = 1 - (event.clientY - rect.top) / rect.height * 2;
            const eye = [0, 1, 2].map((i) => pose.eye[i] + pose.right[i] * ndcX * span / 2 + pose.up[i] * ndcY * span / (2 * aspect));
            const hit = pickSolid(pickSolids, eye, pose.forward);
            if (hit) selectElement(hit); else clearSelection();
          }
          setOrbiting(false);
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        }}
        onPointerCancel={(event) => { touches.current.delete(event.pointerId); drag.current = null; setOrbiting(false); }}
        
      >
        {webgl && elements.length > 0 ? (
          <Scene3DCanvas setup={posedSetup} view={view}
            selectedIds={selectedElementIds}
            onAimLive={(id, aim) => updateElement(id, aim, false)}
            onAimCommit={commitCurrentState}
            width={Math.max(1, Math.round((orbiting || playback.isPlaying ? 640 : 1400) * Math.min(1, viewportSize.width / viewportSize.height)))}
            height={Math.max(1, Math.round((orbiting || playback.isPlaying ? 640 : 1400) * Math.min(1, viewportSize.height / viewportSize.width)))} />
        ) : nativeFrame ? (
          <canvas
            ref={nativeCanvas}
            role="img"
            aria-label={t('canvasShot.constructCadLiveScene')}
            width={nativeFrame.width}
            height={nativeFrame.height}
            className="pointer-events-none h-full w-full object-contain"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          />
        ) : (
          <p className="grid h-full place-items-center px-3 text-center text-xs text-slate-300">{t('canvasShot.drawWallPreview')}</p>
        )}
      </div>
      <div className="pointer-events-none absolute bottom-1 left-1 z-10 opacity-80"><SceneLightingControls viewKey={viewKey} view={view} /></div>
    </section>
  );
}


type PaneType = 'top' | 'camera' | 'perspective';
type LayoutMode = 'single' | 'dual' | 'quad';
const PANE_TYPES: PaneType[] = ['perspective', 'top', 'camera'];
const DEFAULT_PANES: PaneType[] = ['top', 'camera', 'perspective', 'perspective'];
const LAYOUT_KEY = 'osd.multiView';

function readLayout(): { mode: LayoutMode; panes: PaneType[] } {
  try {
    const parsed = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? 'null') as { mode?: string; panes?: string[] } | null;
    const panes = (parsed?.panes ?? []).map((v) => v === 'front' || v === 'left' ? 'perspective' : v).filter((v): v is PaneType => PANE_TYPES.includes(v as PaneType));
    const mode: LayoutMode = parsed?.mode === 'dual' || parsed?.mode === 'quad' ? parsed.mode : 'single';
    return { mode, panes: [...panes, ...DEFAULT_PANES].slice(0, 4) };
  } catch { return { mode: 'single', panes: DEFAULT_PANES }; }
}

/** Camera viewfinder pane: pick a camera, see its live framing. */
function CameraPane() {
  const { t } = useLanguage();
  const { activeSetup, selectedElementIds, selectElement, clearSelection, updateElement, commitCurrentState } = useFloorPlan();
  const cameras = activeSetup.elements.filter((e) => e.type === 'camera') as CameraElement[];
  const [pickedId, setPickedId] = useState<string | null>(null);
  const selected = cameras.find((c) => selectedElementIds.includes(c.id));
  const camera = cameras.find((c) => c.id === pickedId) ?? selected ?? cameras[0];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [, setReady] = useState(false);
  // Solids for click picking: raycast their bounding boxes from the camera.
  const pickSolids = useMemo(() => [
    ...buildWallPreview(activeSetup.elements, activeSetup.layers, activeSetup.gridSettings, true),
    ...buildAssetPreview(activeSetup.elements, activeSetup.layers, activeSetup.gridSettings, { personDetail: 'low' }),
  ], [activeSetup]);
  if (!camera) {
    return <div className="grid h-full place-items-center bg-slate-950 px-4 text-center text-xs text-slate-300">
      <p>{t('view.noCamera')}</p></div>;
  }
  const aspect = ASPECT_RATIOS.find(({ value }) => value === camera.aspectRatio)?.ratio ?? 16 / 9;
  const slider = "w-20 accent-sky-500";
  const picked = activeSetup.elements.find((e) => selectedElementIds.includes(e.id) && e.id !== camera.id);
  // Click a scene element in the camera view to select it (inspector
  // follows); click empty space to clear. The image is letterboxed
  // (object-contain), so map the click into the displayed image rect.
  const pickAt = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest('select, input, button, label')) return;
    const pose = getViewfinderPose(camera, activeSetup.gridSettings, START_SLOT);
    const canvas = canvasRef.current;
    if (!pose || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / aspect, rect.height);
    const imgW = scale * aspect, imgH = scale;
    const x = event.clientX - rect.left - (rect.width - imgW) / 2;
    const y = event.clientY - rect.top - (rect.height - imgH) / 2;
    if (x < 0 || y < 0 || x > imgW || y > imgH) { clearSelection(); return; }
    const ndcX = x / imgW * 2 - 1, ndcY = 1 - y / imgH * 2;
    const dir = [0, 1, 2].map((i) => pose.forward[i]
      + pose.right[i] * ndcX * pose.tanHalfHorizontal
      + pose.up[i] * ndcY * pose.tanHalfHorizontal / aspect);
    const best = pickSolid(pickSolids, pose.eye, dir, camera.id);
    if (best) selectElement(best); else clearSelection();
  };
  return (
    <div className="relative flex h-full min-h-0 flex-col bg-black" data-testid="camera-pane"
      data-picked={picked?.id ?? ''}
      onPointerDown={pickAt}>
      <div className="absolute left-1 top-8 z-30 flex items-center gap-2 text-xs text-slate-200">
        <label className="flex items-center gap-1.5">{t('view.selectCamera')}
          <select value={camera.id} onChange={(e) => { setPickedId(e.target.value); selectElement(e.target.value); }}
            aria-label={t('view.selectCamera')}
            className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100">
            {cameras.map((c) => (
              <option key={c.id} value={c.id}>{t('view.cameraLabel', { label: c.cameraLabel || 'A' })}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="absolute inset-0">
        <ViewfinderScene setup={activeSetup} camera={camera} slotKey={START_SLOT}
          aspectRatio={aspect} canvasRef={canvasRef} onReady={setReady} />
      </div>
      <div className="absolute inset-x-1 bottom-1 z-30 flex flex-wrap items-center gap-x-3 gap-y-1 rounded bg-slate-950/85 px-2 py-1 text-[11px] text-slate-200"
        onDoubleClick={(e) => e.stopPropagation()}>
        <label className="flex items-center gap-1">{t('inspector.lensFocalLength')}
          <input type="range" min={14} max={200} step={1} value={camera.focalLength} aria-label={t('inspector.lensFocalLength')}
            className={slider}
            onChange={(e) => { const mm = e.currentTarget.valueAsNumber; updateElement(camera.id, { focalLength: mm, fovAngle: calculateFovAngle(mm, camera.sensorFormat) }, false); }}
            onPointerUp={commitCurrentState} onKeyUp={commitCurrentState} />
          <span className="font-mono text-sky-400">{camera.focalLength}mm</span>
        </label>
        <label className="flex items-center gap-1">{t('inspector.cameraHeight')}
          <select value={camera.cameraHeight} aria-label={t('inspector.cameraHeight')}
            onChange={(e) => updateElement(camera.id, { cameraHeight: e.target.value as CameraElement['cameraHeight'] })}
            className="rounded border border-slate-700 bg-slate-950 px-1 py-0.5 text-[11px] text-slate-100">
            {CAMERA_HEIGHTS.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
            {!CAMERA_HEIGHTS.some((h) => h.value === camera.cameraHeight) &&
              <option value={camera.cameraHeight}>{camera.cameraHeight}</option>}
          </select>
        </label>
        <label className="flex items-center gap-1">{t('vf.tilt')}
          <input type="range" min={-MAX_CAMERA_TILT_DEG} max={MAX_CAMERA_TILT_DEG} step={1}
            value={getViewfinderTilt(camera)} aria-label={t('vf.tilt')} className={slider}
            onChange={(e) => updateElement(camera.id, { tiltDeg: e.currentTarget.valueAsNumber }, false)}
            onPointerUp={commitCurrentState} onKeyUp={commitCurrentState} />
          <span className="font-mono text-sky-400">{Math.round(getViewfinderTilt(camera))}°</span>
        </label>
        <label className="flex items-center gap-1">{t('vf.pan')}
          <input type="range" min={0} max={360} step={1} aria-label={t('vf.pan')} className={slider}
            value={((camera.rotation % 360) + 360) % 360}
            onChange={(e) => updateElement(camera.id, { rotation: e.currentTarget.valueAsNumber }, false)}
            onPointerUp={commitCurrentState} onKeyUp={commitCurrentState} />
          <span className="font-mono text-sky-400">{Math.round(((camera.rotation % 360) + 360) % 360)}°</span>
        </label>
      </div>
    </div>
  );
}

/** Top plan pane: left-drag on bare canvas rotates the plan around its
 * centre, middle-drag pans, right-drag dollies (zoom). Element editing
 * keeps working when the press lands on an element. */
function TopPane() {
  const [view, setView] = useState({ angle: 0, x: 0, y: 0, zoom: 1 });
  const drag = useRef<{ id: number; x: number; y: number; button: number } | null>(null);
  return (
    <div className="relative h-full min-h-0 overflow-hidden bg-slate-950"
      data-testid="top-pane" data-angle={view.angle} data-zoom={view.zoom} data-pan={`${view.x},${view.y}`}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDownCapture={(e) => {
        const bare = (e.target as HTMLElement).id === 'floor-plan-svg';
        if (e.button === 1 || e.button === 2 || (e.button === 0 && bare)) {
          e.preventDefault(); e.stopPropagation();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, button: e.button };
        }
      }}
      onPointerMoveCapture={(e) => {
        const d = drag.current; if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        drag.current = { ...d, x: e.clientX, y: e.clientY };
        setView((v) => d.button === 0 ? { ...v, angle: v.angle + dx * .4 }
          : d.button === 1 ? { ...v, x: v.x + dx, y: v.y + dy }
          : { ...v, zoom: Math.max(.2, Math.min(5, v.zoom * Math.exp(-dy * .01))) });
      }}
      onPointerUpCapture={() => { drag.current = null; }}
      onPointerCancelCapture={() => { drag.current = null; }}>
      <div className="absolute inset-0" style={{ transform: `translate(${view.x}px, ${view.y}px) rotate(${view.angle}deg) scale(${view.zoom})` }}>
        <SplitCanvasArea />
      </div>
    </div>
  );
}

export function PlanCanvasWorkspace({ focused, onToggleFocus }: { focused: boolean; onToggleFocus: () => void }) {
  const { t } = useLanguage();
  const [layout, setLayout] = useState(readLayout);
  const [maximized, setMaximized] = useState<number | null>(null);
  useEffect(() => {
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch { /* private window */ }
  }, [layout]);
  const paneCount = layout.mode === 'quad' ? 4 : layout.mode === 'dual' ? 2 : 1;
  const entries = (maximized !== null && layout.mode !== 'single' ? [maximized] : Array.from({ length: paneCount }, (_, i) => i))
    .map((index) => ({ index, type: layout.panes[index] }));
  const setMode = (mode: LayoutMode) => { setMaximized(null); setLayout((l) => ({ ...l, mode })); };
  // Every pane picks its type independently: two top views (or two
  // perspective / camera views) may sit side by side; top panes edit the
  // same scene data through context, so edits in one refresh the other.
  const setPaneType = (index: number, type: PaneType) => setLayout((l) => {
    const panes = [...l.panes];
    panes[index] = type;
    return { ...l, panes };
  });
  const [activePane, setActivePane] = useState(0);
  const paneBody = (type: PaneType, index: number) => {
    switch (type) {
      case 'top': return <TopPane />;
      case 'camera': return <CameraPane />;
      default: return <LiveWallView viewSuffix={`:persp${index}`} />;
    }
  };
  const layoutButtons: { mode: LayoutMode; icon: typeof Square; label: string }[] = [
    { mode: 'single', icon: Square, label: t('view.single') },
    { mode: 'dual', icon: Columns2, label: t('view.dual') },
    { mode: 'quad', icon: Grid2x2, label: t('view.quad') },
  ];
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden print:hidden">
      <div className="@container/plan relative min-h-0 min-w-0 flex-1 overflow-hidden">
        <div className={`grid h-full w-full gap-1 bg-slate-900 p-1 ${entries.length === 4 ? 'grid-cols-2 grid-rows-2' : entries.length === 2 ? 'grid-cols-2 grid-rows-1' : 'grid-cols-1 grid-rows-1'}`}>
          {entries.map(({ index, type }) => (
            <section key={index} data-testid="view-pane" aria-label={t(`view.${type}`)}
              data-active={activePane === index || undefined}
              onPointerDownCapture={() => setActivePane(index)}
              onDoubleClickCapture={(e) => {
                if (layout.mode === 'single') return;
                if ((e.target as HTMLElement).closest('select, input, textarea, button')) return;
                setMaximized(maximized === null ? index : null);
              }}
              className={`relative min-h-0 min-w-0 overflow-hidden rounded border-2 ${activePane === index ? 'border-sky-500' : 'border-slate-600'}`}>
              <div className="absolute inset-0">
                {paneBody(type, index)}
              </div>
              <div className="absolute left-1 top-1 z-30 flex items-center gap-1">
                <select value={type}
                  onChange={(e) => setPaneType(index, e.target.value as PaneType)}
                  aria-label={t('view.paneType', { n: index + 1 })}
                  className="w-auto max-w-32 truncate rounded border border-slate-700 bg-slate-950/90 px-1.5 py-0.5 text-xs text-slate-100">
                  {PANE_TYPES.map((option) => (
                    <option key={option} value={option}>{t(`view.${option}`)}</option>
                  ))}
                </select>
                {layout.mode !== 'single' && <button type="button" onClick={() => setMaximized(maximized === null ? index : null)}
                  aria-label={maximized === null ? t('view.maximize') : t('view.restore')}
                  title={maximized === null ? t('view.maximize') : t('view.restore')}
                  className="rounded bg-slate-950/90 p-1 text-slate-300 hover:bg-slate-700">
                  {maximized === null ? <Maximize2 className="size-3.5" /> : <Minimize2 className="size-3.5" />}
                </button>}
              </div>
            </section>
          ))}
        </div>
        <div className="studio-plan-tools absolute right-3 top-3 z-20 flex items-center gap-1">
          <div role="group" aria-label={t('view.layout')}
            className="flex items-center gap-0.5 rounded-lg border border-slate-600 bg-slate-900 p-0.5 shadow-md">
            {layoutButtons.map(({ mode, icon: Icon, label }) => (
              <button key={mode} type="button" aria-pressed={layout.mode === mode} title={label} aria-label={label}
                onClick={() => setMode(mode)}
                className={`rounded-md p-1.5 text-slate-100 hover:bg-slate-700 ${layout.mode === mode ? 'bg-sky-600' : ''}`}>
                <Icon className="size-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
          <CanvasQuickControls />
          <button type="button" className="studio-focus-toggle" onClick={onToggleFocus}
            aria-pressed={focused} aria-label={t('canvasShot.focusFloorPlan')}
            title={focused ? t('canvasShot.restoreWorkspacePanels') : t('canvasShot.focusFloorPlanHidePanels')}>
            {focused ? <Minimize size={16} /> : <Maximize size={16} />}
            <span className="hidden @3xl/plan:inline">{focused ? t('common.restore') : t('canvasShot.focus')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
