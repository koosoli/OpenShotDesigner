import type { SceneLightingSettings } from '../../domain/printing/sceneRenderView';
import { updateSceneView } from '../../utils/sceneViewSession';
import { useLanguage } from '../../i18n/LanguageContext';

export function SceneLightingControls({ view, ...target }: { view: SceneLightingSettings } &
  ({ viewKey: string } | { onChange: (patch: Partial<SceneLightingSettings>) => void })) {
  const { t } = useLanguage();
  const update = (patch: Partial<SceneLightingSettings>) => 'onChange' in target ? target.onChange(patch) : updateSceneView(target.viewKey, patch);
  return <div className="space-y-1 border-t border-slate-500/20 px-3 py-2 text-xs">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <label className="flex items-center gap-2"><input type="checkbox" checked={view.lighting}
        onChange={event => update({ lighting: event.target.checked })} />{t('canvasShot.simulateLighting')}</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={view.lighting && view.bounce} disabled={!view.lighting}
        onChange={event => update({ bounce: event.target.checked })} />{t('canvasShot.bounceLight')}</label>
    </div>
    {view.lighting && <>
      <label className="flex items-center gap-2">{t('canvasShot.ambientLight')}<input aria-label={t('canvasShot.ambientLight')} type="range" min="0" max="1" step="0.01"
        value={view.ambient} onChange={event => update({ ambient: event.target.valueAsNumber })} /></label>
      <label className="flex items-center gap-2">{t('canvasShot.beamTilt')}<input aria-label={t('canvasShot.previewBeamTilt')} type="range" min="-60" max="80" step="1"
        value={view.lightTilt} onChange={event => update({ lightTilt: event.target.valueAsNumber })} />{t('canvasShot.degreesDown', { n: view.lightTilt })}</label>
      <p className="text-[10px] opacity-75">{t('canvasShot.lightingNote')}</p>
    </>}
  </div>;
}
