import { useFloorPlan } from '../../context/FloorPlanContext';
import { useSceneView } from '../canvas/useSceneView';
import { SceneLightingControls } from '../canvas/SceneLightingControls';
import { useLanguage } from '../../i18n/LanguageContext';

export function ViewfinderLightingControls({ ready }: { ready: boolean }) {
  const { t } = useLanguage();
  const { project, activeSetup } = useFloorPlan();
  const viewKey = project.id + ':' + activeSetup.id;
  const view = useSceneView(viewKey);
  return <fieldset disabled={!ready} className="bg-slate-900 text-slate-200 disabled:opacity-60">
    <legend className="sr-only">{t('vf.lighting')}</legend>
    <SceneLightingControls viewKey={viewKey} view={view} />
    {!ready && <p className="px-3 pb-2 text-[10px] text-slate-400">{t('vf.lightingHint')}</p>}
  </fieldset>;
}
