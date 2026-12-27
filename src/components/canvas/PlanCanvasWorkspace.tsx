import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, Maximize, Minimize } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { posePlanElements } from '../../domain/plan/poseAtBeat';
import { buildAssetPreview } from '../../domain/plan/assetPreview';
import { buildWallPreview } from '../../domain/plan/wallPreview';
import { CanvasQuickControls } from './CanvasQuickControls';
import { PlanPreviewButton } from './PlanPreviewButton';
import { SplitCanvasArea } from './SplitCanvasArea';
import { useConstructCadFrame } from './useConstructCadFrame';
import { zoomSceneView } from '../../domain/plan/sceneViewGesture';
import { Scene3DCanvas } from './Scene3DCanvas';
import { SceneLightingControls } from './SceneLightingControls';
import { useSceneView } from './useSceneView';
import { readSceneView, updateSceneView } from '../../utils/sceneViewSession';
import { useLanguage } from '../../i18n/LanguageContext';
const NO_SOLIDS: ReturnType<typeof buildAssetPreview> = [];

function LiveWallView({ size }: { size: number }) {
  const { t } = useLanguage();
  const { activeSetup, project, selectedElementIds, updateElement, commitCurrentState, playback } = useFloorPlan();
  const viewKey = project.id + ':' + activeSetup.id;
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
  const drag = useRef<{ id: number; x: number; y: number; orbit: boolean } | null>(null);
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
      className={`flex min-h-0 min-w-0 shrink-0 flex-col bg-slate-950 text-slate-100 ${fullscreen ? 'fixed inset-0 z-[100]' : ''}`}
      style={fullscreen ? undefined : { flexBasis: `${size}%` }}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 px-3 py-1.5 text-xs">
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
            id: event.pointerId, x: event.clientX, y: event.clientY,
            orbit: event.button === 0 || (event.button === 1 && event.shiftKey),
          };
          setOrbiting(drag.current.orbit);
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
          if (previous.orbit) {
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
          drag.current = null;
          setOrbiting(false);
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        }}
        onPointerCancel={(event) => { touches.current.delete(event.pointerId); drag.current = null; setOrbiting(false); }}
        onDoubleClick={() => updateSceneView(viewKey, { zoom: 1, panX: 0, panY: 0 })}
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
      <SceneLightingControls viewKey={viewKey} view={view} />
      <p className="px-3 py-1.5 text-[10px] text-slate-400">{t('canvasShot.orbitHint')}</p>
    </section>
  );
}

export function PlanCanvasWorkspace({ focused, onToggleFocus }: { focused: boolean; onToggleFocus: () => void }) {
  const { t } = useLanguage();
  const [showLive3D, setShowLive3D] = useState(false);
  const [panelSize, setPanelSize] = useState(40);
  const workspace = useRef<HTMLDivElement>(null);
  const [sideBySide, setSideBySide] = useState(() => window.matchMedia('(min-width: 768px)').matches);
  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 768px)');
    const update = () => setSideBySide(breakpoint.matches);
    breakpoint.addEventListener('change', update);
    return () => breakpoint.removeEventListener('change', update);
  }, []);
  const resize = (size: number) => setPanelSize(Math.round(Math.max(25, Math.min(75, size))));
  return (
    <div ref={workspace} className="relative flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row print:hidden">
      <div className="@container/plan relative min-h-0 min-w-0 flex-1 overflow-hidden">
        <SplitCanvasArea />
        <div className="studio-plan-tools absolute right-3 top-3 z-20 flex items-center gap-1">
          <CanvasQuickControls />
          {showLive3D && <PlanPreviewButton />}
          <button
            type="button"
            aria-pressed={showLive3D}
            onClick={() => setShowLive3D((open) => !open)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 shadow-md hover:bg-slate-700 aria-pressed:border-sky-400"
          >
            <Box className="size-3.5" aria-hidden="true" />
            {t('canvasShot.live3d')}
          </button>
          <button type="button" className="studio-focus-toggle" onClick={onToggleFocus}
            aria-pressed={focused} aria-label={t('canvasShot.focusFloorPlan')}
            title={focused ? t('canvasShot.restoreWorkspacePanels') : t('canvasShot.focusFloorPlanHidePanels')}>
            {focused ? <Minimize size={16} /> : <Maximize size={16} />}
            <span className="hidden @3xl/plan:inline">{focused ? t('common.restore') : t('canvasShot.focus')}</span>
          </button>
        </div>
      </div>
      {showLive3D && <>
        {/* A movable WAI-ARIA window separator is a keyboard-operated range widget. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        <div role="separator" tabIndex={0} aria-label={t('canvasShot.resizeLive3dPanel')}
          aria-orientation={sideBySide ? 'vertical' : 'horizontal'}
          aria-valuemin={25} aria-valuemax={75} aria-valuenow={panelSize}
          className="h-2 shrink-0 cursor-row-resize touch-none bg-slate-700 hover:bg-sky-500 focus-visible:bg-sky-500 md:h-auto md:w-2 md:cursor-col-resize"
          onPointerDown={event => {
            if (event.button === 0 && event.isPrimary) event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={event => {
            const bounds = workspace.current?.getBoundingClientRect();
            if (!bounds || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
            resize(sideBySide ? 100 * (bounds.right - event.clientX) / bounds.width
              : 100 * (bounds.bottom - event.clientY) / bounds.height);
          }}
          onKeyDown={event => {
            const grow = sideBySide ? 'ArrowLeft' : 'ArrowUp';
            const shrink = sideBySide ? 'ArrowRight' : 'ArrowDown';
            if (event.key !== grow && event.key !== shrink) return;
            event.preventDefault();
            resize(panelSize + (event.key === grow ? 5 : -5));
          }} />
        <LiveWallView size={panelSize} />
      </>}
    </div>
  );
}
