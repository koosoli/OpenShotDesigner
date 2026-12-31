import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { SceneSetup } from '../../types';
import type { SceneRenderView } from '../../domain/printing/sceneRenderView';
import type { ViewfinderPose } from '../../domain/camera/viewfinderScene';
import { buildAssetPreview } from '../../domain/plan/assetPreview';
import { buildWallPreview, projectWallPreview } from '../../domain/plan/wallPreview';
import { buildLightBlockers, buildPreviewLights, previewLightSummary } from '../../domain/plan/sceneLighting';
import { aimFromDirection, directionFromScreen, lightAimTargets, projectOrthographic, type LightAimTarget } from '../../domain/plan/lightAim';
import { buildScenePreviewMesh, litLimitNote, sceneOrbitPose, sceneFallbackViewBox } from '../../domain/plan/scenePreviewMesh';
import { createViewfinderRenderer } from '../viewfinder/viewfinderWebGL';
import { useLanguage } from '../../i18n/LanguageContext';
import { useModelMeshVersion } from '../../utils/modelAssets';

type Vec3 = [number, number, number];
const NO_IDS: readonly string[] = [];

export interface BeamAim { beamPanDeg: number; beamTiltDeg: number }
interface Props {
  setup: SceneSetup; view: SceneRenderView; width: number; height: number;
  onSnapshot?: (png: string | undefined, lightingApplied: boolean) => void;
  /** Selected elements. Selected lights get a beam handle while simulated lighting is on. */
  selectedIds?: readonly string[];
  /** Live aim while a handle is dragged; the caller records history on commit. */
  onAimLive?: (id: string, aim: BeamAim) => void;
  onAimCommit?: () => void;
}
export function Scene3DCanvas({ setup, view, width, height, onSnapshot, selectedIds = NO_IDS, onAimLive, onAimCommit }: Props) {
  const { t, lang } = useLanguage();
  const { elements, layers, gridSettings } = setup;
  const [available, setAvailable] = useState(true);
  // The SVG fallback draws one node per triangle, so it takes the lightest people.
  const personDetail = available ? undefined : 'low';
  // Imported-model meshes load async; rebuild when one lands.
  const modelMeshVersion = useModelMeshVersion();
  const solids = useMemo(() => [...buildWallPreview(elements, layers, gridSettings, true),
    ...buildAssetPreview(elements, layers, gridSettings, { lightTiltDeg: view.lightTilt, personDetail })],
  // eslint-disable-next-line react-hooks/exhaustive-deps -- modelMeshVersion is the async invalidation signal
  [elements, layers, gridSettings, view.lightTilt, personDetail, modelMeshVersion]);
  const lights = useMemo(() => buildPreviewLights(elements, layers, gridSettings, view.lightTilt), [elements, layers, gridSettings, view.lightTilt]);
  const blockers = useMemo(() => view.lighting ? buildLightBlockers(solids, elements) : [], [solids, elements, view.lighting]);
  const mesh = useMemo(() => buildScenePreviewMesh(solids, view.lighting ? { lights, blockers, ambient: view.ambient, bounce: view.bounce } : undefined),
    [solids, view.lighting, view.ambient, view.bounce, lights, blockers]);
  const pose = useMemo(() => sceneOrbitPose(solids, view, width / height), [solids, view, width, height]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const overlay = useRef<SVGSVGElement>(null);
  const renderer = useRef<ReturnType<typeof createViewfinderRenderer>>(null);
  const snapshot = useRef(onSnapshot);
  const aimDrag = useRef<{ pointerId: number; id: string; pivot: Vec3; rotationDeg: number; direction: Vec3; length: number; pose: ViewfinderPose } | null>(null);
  useLayoutEffect(() => { snapshot.current = onSnapshot; }, [onSnapshot]);
  const [tiledSupported, setTiledSupported] = useState(false);
  const [revision, setRevision] = useState(0);
  const fallback = useMemo(() => !available ? projectWallPreview(solids, view.angle, view.tilt) : null,
    [available, solids, view.angle, view.tilt]);
  const aimTargets = useMemo(() => view.lighting && available
    ? lightAimTargets(elements, layers, gridSettings, selectedIds, view.lightTilt) : [],
  [elements, layers, gridSettings, selectedIds, view.lighting, view.lightTilt, available]);
  // The handle reaches across the whole view, so the pointer can always land on it at any zoom.
  const handleLength = (pose.orthographicSpan || 1) * .4;
  // Footprint outline of the selected elements on the ground plane, so the
  // 3D position can be checked against the floor plan even when a tall
  // facade covers the ground behind it.
  const footprints = solids.filter((solid) => selectedIds.includes(solid.wallId) && !solid.smooth)
    .map((solid) => {
      const minZ = Math.min(...solid.corners.map((c) => c.z));
      const base = solid.corners.filter((c) => c.z === minZ);
      return base.map((c) => projectOrthographic(pose, width, height, [c.x, c.y, 0] as Vec3));
    }).filter((points) => points.length >= 3);
  // Bright 3D bounding-box edges of the selection, matching the camera
  // view outline, so the picked element stands out in perspective too.
  const selectionEdges = (() => {
    const byId = new Map<string, { lo: number[]; hi: number[] }>();
    for (const solid of solids) {
      if (!selectedIds.includes(solid.wallId)) continue;
      const box = byId.get(solid.wallId) ?? { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] };
      for (const c of solid.corners) {
        [c.x, c.y, c.z].forEach((v, i) => { box.lo[i] = Math.min(box.lo[i], v); box.hi[i] = Math.max(box.hi[i], v); });
      }
      byId.set(solid.wallId, box);
    }
    const edges: { key: string; from: [number, number]; to: [number, number] }[] = [];
    for (const [id, box] of byId) {
      const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => projectOrthographic(pose, width, height, [
        n & 1 ? box.hi[0] : box.lo[0], n & 2 ? box.hi[1] : box.lo[1], n & 4 ? box.hi[2] : box.lo[2],
      ] as Vec3));
      for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
        const b = a | bit;
        if (b !== a) edges.push({ key: `${id}-${a}-${b}`, from: corners[a], to: corners[b] });
      }
    }
    return edges;
  })();
  const handles = aimTargets.map((target: LightAimTarget) => {
    const tip = target.pivot.map((v, i) => v + handleLength * target.direction[i]) as Vec3;
    return { ...target, from: projectOrthographic(pose, width, height, target.pivot), to: projectOrthographic(pose, width, height, tip) };
  });
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const lost = (event: Event) => { event.preventDefault(); setAvailable(false); snapshot.current?.(undefined, false); };
    const restored = () => setRevision(value => value + 1);
    element.addEventListener('webglcontextlost', lost);
    element.addEventListener('webglcontextrestored', restored);
    renderer.current = createViewfinderRenderer(element);
    setAvailable(Boolean(renderer.current));
    return () => {
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('webglcontextrestored', restored);
      renderer.current?.dispose(); renderer.current = null;
    };
  }, [revision]);
  useLayoutEffect(() => {
    const activeRenderer = renderer.current;
    if (activeRenderer?.draw(mesh, pose)) onSnapshot?.(canvas.current?.toDataURL('image/png'), view.lighting);
    setTiledSupported(Boolean(activeRenderer?.supportsTiledLighting));
  }, [mesh, pose, width, height, revision, onSnapshot, view.lighting]);
  useLayoutEffect(() => {
    if (available || !svg.current || !onSnapshot) return;
    let cancelled = false;
    const image = new Image();
    const source = new XMLSerializer().serializeToString(svg.current);
    image.onload = () => {
      if (cancelled) return;
      const buffer = document.createElement('canvas'); buffer.width = width; buffer.height = height;
      const ctx = buffer.getContext('2d');
      ctx?.drawImage(image, 0, 0, width, height);
      onSnapshot(ctx ? buffer.toDataURL('image/png') : undefined, false);
    };
    image.onerror = () => { if (!cancelled) onSnapshot(undefined, false); };
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
    return () => { cancelled = true; };
  }, [available, fallback, width, height, onSnapshot]);

  // The handle's own pointer events stop here, so dragging it does not orbit the view.
  const startAim = (handle: LightAimTarget, event: ReactPointerEvent<SVGCircleElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    // The view is fixed for the whole drag, so the solver does not chase its own bounds.
    aimDrag.current = { pointerId: event.pointerId, id: handle.id, pivot: handle.pivot, rotationDeg: handle.rotationDeg, direction: handle.direction, length: handleLength, pose };
  };
  const moveAim = (event: ReactPointerEvent<SVGCircleElement>) => {
    const drag = aimDrag.current;
    const element = overlay.current;
    if (!drag || drag.pointerId !== event.pointerId || !element) return;
    const matrix = element.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    drag.direction = directionFromScreen(drag.pose, width, height, drag.pivot, [point.x, point.y], drag.direction, drag.length);
    onAimLive?.(drag.id, aimFromDirection(drag.direction, drag.rotationDeg));
  };
  const endAim = (event: ReactPointerEvent<SVGCircleElement>) => {
    if (aimDrag.current?.pointerId !== event.pointerId) return;
    aimDrag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    onAimCommit?.();
  };

  // Domain summaries are English templates; rebuild them for display only,
  // falling back to the original text when a template does not match.
  const summaryMatch = /^(\d+) emitting lights? · relative brightness, not calibrated lux$/.exec(previewLightSummary(lights));
  const lightSummary = lang === 'zh' && summaryMatch
    ? t(lights.length === 1 ? 'canvasShot.emittingLightOne' : 'canvasShot.emittingLightsMany', { count: lights.length })
    : previewLightSummary(lights);
  const rawLimitNote = litLimitNote(mesh.lit, tiledSupported);
  const limitMatch = /^ · preview limit: first (\d+) lights, up to (\d+) shadow casters$/.exec(rawLimitNote);
  const limitNote = lang === 'zh' && limitMatch
    ? t('canvasShot.previewLimitNote', { lights: limitMatch[1], blockers: limitMatch[2] })
    : rawLimitNote;
  return <div className="relative size-full overflow-hidden bg-slate-950">
    <canvas ref={canvas} width={width} height={height} role="img" aria-label={t('canvasShot.scene3dPreview')}
      className={`size-full object-contain ${available ? '' : 'hidden'}`} />
    {!available && fallback && <svg ref={svg} xmlns="http://www.w3.org/2000/svg" width={width} height={height}
      role="img" aria-label={t('canvasShot.scene3dFallback')} viewBox={sceneFallbackViewBox(fallback.viewBox, view, width / height)} className="size-full">
      <rect x="-10000000" y="-10000000" width="20000000" height="20000000" fill="#0f172a" />
      {fallback.faces.map(face => <g key={face.key}><polygon points={face.points} fill={face.color}
        stroke={face.seam ? face.color : undefined} strokeWidth={face.seam ? 1.5 : undefined} />
        {face.shade > 0 && <polygon points={face.points} fill="black" fillOpacity={face.shade} />}</g>)}
    </svg>}
    {(footprints.length > 0 || selectionEdges.length > 0) && <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true"
      data-testid="perspective-selection-outline"
      className="pointer-events-none absolute inset-0 size-full print:hidden">
      {footprints.map((points, i) => <polygon key={i}
        points={points.map(([x, y]) => `${x},${y}`).join(' ')}
        fill="rgba(250,204,21,0.16)" stroke="#facc15" strokeWidth={3.5} strokeDasharray="9 5" />)}
      {selectionEdges.map((e) => <g key={e.key}>
        <line x1={e.from[0]} y1={e.from[1]} x2={e.to[0]} y2={e.to[1]} stroke="#0f172a" strokeWidth={6} strokeLinecap="round" />
        <line x1={e.from[0]} y1={e.from[1]} x2={e.to[0]} y2={e.to[1]} stroke="#facc15" strokeWidth={3} strokeLinecap="round" />
      </g>)}
    </svg>}
    {handles.length > 0 && <svg ref={overlay} viewBox={`0 0 ${width} ${height}`} aria-label={t('canvasShot.beamAimHandles')}
      className="pointer-events-none absolute inset-0 size-full print:hidden">
      {handles.map(handle => <g key={handle.id}>
        <line x1={handle.from[0]} y1={handle.from[1]} x2={handle.to[0]} y2={handle.to[1]}
          stroke="#fbbf24" strokeWidth={2} strokeDasharray="8 5" />
        <circle cx={handle.from[0]} cy={handle.from[1]} r={3} fill="#fbbf24" />
        <circle cx={handle.to[0]} cy={handle.to[1]} r={9} fill="#fbbf24" stroke="#0f172a" strokeWidth={2}
          className="pointer-events-auto cursor-grab touch-none" data-aim-handle={handle.id}
          aria-label={t('canvasShot.aimLightBeam')}
          onPointerDown={event => startAim(handle, event)} onPointerMove={moveAim}
          onPointerUp={endAim} onLostPointerCapture={endAim} />
      </g>)}
    </svg>}
    {view.lighting && <p className="absolute bottom-1 left-2 rounded bg-slate-950/80 px-2 text-[10px] text-slate-200 print:hidden">
      {available ? `${lightSummary}${limitNote}${handles.length > 0 ? t('canvasShot.dragAmberHandle') : ''}`
        : t('canvasShot.webglUnavailable')}
    </p>}
  </div>;
}
