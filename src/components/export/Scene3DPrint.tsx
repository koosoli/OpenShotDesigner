import { useCallback, useState } from 'react';
import type { SceneSetup } from '../../types';
import type { SceneRenderView } from '../../domain/printing/sceneRenderView';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { Scene3DCanvas } from '../canvas/Scene3DCanvas';
import { SceneLightingControls } from '../canvas/SceneLightingControls';
import { useLanguage } from '../../i18n/LanguageContext';

export function Scene3DPrintOptions({ view, onChange }: { view: SceneRenderView; onChange: (patch: Partial<SceneRenderView>) => void }) {
  const { t } = useLanguage();
  return <div className="grid gap-2">
      <label className="flex items-center gap-2">{t('export.rotation3d')}<input aria-label={t('export.printRotation3d')} type="range" min="0" max="360" value={view.angle}
        onChange={event => onChange({ angle: event.target.valueAsNumber })} /></label>
      <label className="flex items-center gap-2">{t('export.elevation3d')}<input aria-label={t('export.printElevation3d')} type="range" min="5" max="89" value={view.tilt}
        onChange={event => onChange({ tilt: event.target.valueAsNumber })} /></label>
      <button type="button" className="justify-self-start rounded border border-line px-2 py-1" onClick={() => onChange({ zoom: 1, panX: 0, panY: 0 })}>{t('export.fit3d')}</button>
      <SceneLightingControls view={view} onChange={onChange} />
  </div>;
}

export function Scene3DPrintPage({ view, setup }: { view: SceneRenderView; setup?: SceneSetup }) {
  const { t } = useLanguage();
  // The scene being captured, which is not always the one open in the app.
  const { activeSetup: openSetup } = useFloorPlan();
  const activeSetup = setup ?? openSetup;
  const [frame, setFrame] = useState<{ png?: string; setup: SceneSetup; view: SceneRenderView; lighting: boolean }>();
  const capture = useCallback((png: string | undefined, lighting: boolean) => setFrame({ png, setup: activeSetup, view, lighting }), [activeSetup, view]);
  const png = frame?.setup === activeSetup && frame.view === view ? frame.png : undefined;
  const caption = view.lighting && frame?.lighting ? 'Approximate direct lighting · relative brightness, not calibrated lux'
    : view.lighting ? '3D overview · WebGL unavailable; lighting preview omitted' : '3D overview';
  return <section className="mb-8 break-before-page break-inside-avoid" aria-label="Printed 3D view" aria-busy={!png}>
    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider">Scene 3D View · {activeSetup.name}</h3>
    <div className="hidden" aria-hidden="true"><Scene3DCanvas setup={activeSetup} view={view} width={1600} height={1000} onSnapshot={capture} /></div>
    {png ? <img id="print-scene3d-image" data-setup-id={activeSetup.id} src={png} alt={`3D view of ${activeSetup.name}`} data-caption={caption}
      className="max-h-[150mm] w-full rounded border border-slate-300 object-contain" /> : <p>{t('export.preparing3d')}</p>}
    <p className="mt-2 text-[10px] text-slate-600">{caption}</p>
  </section>;
}
