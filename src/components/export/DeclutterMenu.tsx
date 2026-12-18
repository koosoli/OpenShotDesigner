/**
 * Declutter controls for the blueprint, the same switches as "Declutter Floor Plan"
 * in the inspector. The studio starts from the canvas's own settings; changes here
 * only affect the printout, and Reset returns to what the canvas shows.
 */
import type { DisplaySettings } from '../../context/displaySettings';

type Toggle = [key: keyof DisplaySettings, label: string, fallback: boolean];

const GROUPS: Array<{ title: string; items: Toggle[] }> = [
  { title: 'Plan layers', items: [
    ['showFovCones', 'Camera FOV cones', false], ['showLightBeams', 'Light beams', false],
    ['showWaypoints', 'Waypoints & paths', true], ['showWaypointCues', 'Waypoint cues', false],
    ['showStoryboardThumbs', 'Storyboard frames', true], ['showGrid', 'Grid', false],
  ] },
  { title: 'Labels', items: [
    ['showLabels', 'All labels', true], ['showActorLabels', 'Actors', true], ['showCameraLabels', 'Cameras', true],
    ['showPropLabels', 'Props', true], ['showTrackLabels', 'Tracks', true], ['showMeasurementLabels', 'Measurements', true],
    ['showDoorWindowLabels', 'Doors & windows', true],
  ] },
  { title: 'Lights', items: [
    ['showLightLabels', 'Light labels', true], ['showLightNameLabels', 'Names', true], ['showLightRoleLabels', 'Roles', true],
    ['showLightKelvinLabels', 'Kelvin', false], ['showLightIntensityLabels', 'Dim %', false],
  ] },
  { title: 'On each camera', items: [
    ['showShotNumberOnCamera', 'Shot number', true], ['showShotSizeOnCamera', 'Shot size', false],
    ['showShotLensOnCamera', 'Lens', false], ['showShotAngleOnCamera', 'Angle', false],
  ] },
];

export function DeclutterMenu({ eff, toggle, overrides, onOpacity, onReset }: {
  eff: Partial<Record<keyof DisplaySettings, unknown>>;
  toggle: (key: keyof DisplaySettings, fallback: boolean) => void;
  overrides: Partial<DisplaySettings>;
  onOpacity: (patch: Partial<DisplaySettings>) => void;
  onReset: () => void;
}) {
  const changed = Object.keys(overrides).length;
  const labelOpacity = typeof eff.labelOpacity === 'number' ? eff.labelOpacity : 1;
  const coneOpacity = typeof eff.fovConeOpacity === 'number' ? eff.fovConeOpacity : 1;
  return <details className="relative">
    <summary className="cursor-pointer list-none rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:text-white">
      Declutter{changed ? ` (${changed} changed)` : ''}
    </summary>
    <div className="absolute right-0 z-30 mt-1 grid w-[min(34rem,90vw)] gap-3 rounded-lg border border-slate-700 bg-slate-950 p-3 shadow-xl sm:grid-cols-2">
      {GROUPS.map((group) => <fieldset key={group.title} className="grid gap-1">
        <legend className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{group.title}</legend>
        {group.items.map(([key, label, fallback]) => <label key={key} className="flex items-center gap-1.5 text-[11px] text-slate-200">
          <input type="checkbox" checked={eff[key] === undefined ? fallback : !!eff[key]} onChange={() => toggle(key, fallback)} />
          {label}
        </label>)}
      </fieldset>)}
      <div className="grid gap-2 sm:col-span-2">
        <label className="flex items-center gap-2 text-[11px] text-slate-200">Label opacity
          <input type="range" min={10} max={100} step={5} value={Math.round(labelOpacity * 100)}
            onChange={(event) => onOpacity({ labelOpacity: Number(event.target.value) / 100 })} />
          <span className="w-9 font-mono">{Math.round(labelOpacity * 100)}%</span>
        </label>
        <label className="flex items-center gap-2 text-[11px] text-slate-200">FOV cone opacity
          <input type="range" min={5} max={100} step={5} value={Math.round(coneOpacity * 100)}
            onChange={(event) => onOpacity({ fovConeOpacity: Number(event.target.value) / 100 })} />
          <span className="w-9 font-mono">{Math.round(coneOpacity * 100)}%</span>
        </label>
        <button type="button" onClick={onReset} className="justify-self-start rounded border border-slate-600 px-2 py-0.5 text-[11px] text-slate-200 hover:text-white">
          Reset to what the canvas shows
        </button>
      </div>
    </div>
  </details>;
}
