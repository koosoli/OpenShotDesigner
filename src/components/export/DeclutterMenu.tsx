/**
 * Declutter controls for the blueprint, the same switches as "Declutter Floor Plan"
 * in the inspector. The studio starts from the canvas's own settings; changes here
 * only affect the printout, and Reset returns to what the canvas shows.
 */
import type { DisplaySettings } from '../../context/displaySettings';
import { useLanguage } from '../../i18n/LanguageContext';

type Toggle = [key: keyof DisplaySettings, labelKey: DeclutterLabelKey, fallback: boolean];

type DeclutterLabelKey =
  | 'export.fovCones' | 'export.lightBeams' | 'export.waypointsPaths' | 'export.waypointCues'
  | 'export.storyboardFrames' | 'conn.grid' | 'export.allLabels' | 'export.actors'
  | 'export.cameras' | 'export.props' | 'export.tracks' | 'export.measurements'
  | 'export.doorsWindows' | 'export.lightLabels' | 'export.names' | 'export.roles'
  | 'export.kelvin' | 'export.dimPercent' | 'export.shotNumber' | 'export.shotSize'
  | 'export.lens' | 'export.angle';

type DeclutterGroupKey = 'export.groupPlanLayers' | 'export.groupLabels' | 'export.groupLights' | 'export.groupOnCamera';

const GROUPS: Array<{ titleKey: DeclutterGroupKey; items: Toggle[] }> = [
  { titleKey: 'export.groupPlanLayers', items: [
    ['showFovCones', 'export.fovCones', false], ['showLightBeams', 'export.lightBeams', false],
    ['showWaypoints', 'export.waypointsPaths', true], ['showWaypointCues', 'export.waypointCues', false],
    ['showStoryboardThumbs', 'export.storyboardFrames', true], ['showGrid', 'conn.grid', false],
  ] },
  { titleKey: 'export.groupLabels', items: [
    ['showLabels', 'export.allLabels', true], ['showActorLabels', 'export.actors', true], ['showCameraLabels', 'export.cameras', true],
    ['showPropLabels', 'export.props', true], ['showTrackLabels', 'export.tracks', true], ['showMeasurementLabels', 'export.measurements', true],
    ['showDoorWindowLabels', 'export.doorsWindows', true],
  ] },
  { titleKey: 'export.groupLights', items: [
    ['showLightLabels', 'export.lightLabels', true], ['showLightNameLabels', 'export.names', true], ['showLightRoleLabels', 'export.roles', true],
    ['showLightKelvinLabels', 'export.kelvin', false], ['showLightIntensityLabels', 'export.dimPercent', false],
  ] },
  { titleKey: 'export.groupOnCamera', items: [
    ['showShotNumberOnCamera', 'export.shotNumber', true], ['showShotSizeOnCamera', 'export.shotSize', false],
    ['showShotLensOnCamera', 'export.lens', false], ['showShotAngleOnCamera', 'export.angle', false],
  ] },
];

export function DeclutterMenu({ eff, toggle, overrides, onOpacity, onReset }: {
  eff: Partial<Record<keyof DisplaySettings, unknown>>;
  toggle: (key: keyof DisplaySettings, fallback: boolean) => void;
  overrides: Partial<DisplaySettings>;
  onOpacity: (patch: Partial<DisplaySettings>) => void;
  onReset: () => void;
}) {
  const { t } = useLanguage();
  const changed = Object.keys(overrides).length;
  const labelOpacity = typeof eff.labelOpacity === 'number' ? eff.labelOpacity : 1;
  const coneOpacity = typeof eff.fovConeOpacity === 'number' ? eff.fovConeOpacity : 1;
  return <details className="relative">
    <summary className="cursor-pointer list-none rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:text-white">
      {t('export.declutter')}{changed ? t('export.declutterChanged', { count: changed }) : ''}
    </summary>
    <div className="absolute right-0 z-30 mt-1 grid w-[min(34rem,90vw)] gap-3 rounded-lg border border-slate-700 bg-slate-950 p-3 shadow-xl sm:grid-cols-2">
      {GROUPS.map((group) => <fieldset key={group.titleKey} className="grid gap-1">
        <legend className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{t(group.titleKey)}</legend>
        {group.items.map(([key, labelKey, fallback]) => <label key={key} className="flex items-center gap-1.5 text-[11px] text-slate-200">
          <input type="checkbox" checked={eff[key] === undefined ? fallback : !!eff[key]} onChange={() => toggle(key, fallback)} />
          {t(labelKey)}
        </label>)}
      </fieldset>)}
      <div className="grid gap-2 sm:col-span-2">
        <label className="flex items-center gap-2 text-[11px] text-slate-200">{t('export.labelOpacity')}
          <input type="range" min={10} max={100} step={5} value={Math.round(labelOpacity * 100)}
            onChange={(event) => onOpacity({ labelOpacity: Number(event.target.value) / 100 })} />
          <span className="w-9 font-mono">{Math.round(labelOpacity * 100)}%</span>
        </label>
        <label className="flex items-center gap-2 text-[11px] text-slate-200">{t('export.fovConeOpacity')}
          <input type="range" min={5} max={100} step={5} value={Math.round(coneOpacity * 100)}
            onChange={(event) => onOpacity({ fovConeOpacity: Number(event.target.value) / 100 })} />
          <span className="w-9 font-mono">{Math.round(coneOpacity * 100)}%</span>
        </label>
        <button type="button" onClick={onReset} className="justify-self-start rounded border border-slate-600 px-2 py-0.5 text-[11px] text-slate-200 hover:text-white">
          {t('export.resetToCanvas')}
        </button>
      </div>
    </div>
  </details>;
}
