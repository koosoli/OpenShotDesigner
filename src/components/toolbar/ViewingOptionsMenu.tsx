import { useCallback, useRef, useState } from 'react';
import { ChevronDown, Eye } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import type { CategoryOpacitySettings } from '../../context/FloorPlanContext';
import { MODULE_PICKER_GROUPS, PICKABLE_MODULES } from '../../domain/workspace';
import { useDismiss } from '../common/useDismiss';

/**
 * The element categories with an opacity slider, keyed to the settings object
 * so a renamed field fails here rather than writing an opacity nothing reads.
 */
const OPACITY_CATEGORIES: Array<{ key: keyof CategoryOpacitySettings; label: string }> = [
  { key: 'actors', label: 'Actors & Talent' },
  { key: 'cameras', label: 'Cameras & Cones' },
  { key: 'lights', label: 'Lights & Beams' },
  { key: 'props', label: 'Props' },
  { key: 'architecture', label: 'Walls & Doors' },
  { key: 'shapes', label: 'Basic Shapes' },
];
/** What the plan, the panels and the navigator show: display toggles, visible workspaces, opacity. */
export function ViewingOptionsMenu() {
  const { activeSetup, setGridSettings, displaySettings, updateDisplaySettings, isModuleVisible, setModuleVisible } = useFloorPlan();
  const [isViewingOptionsOpen, setIsViewingOptionsOpen] = useState(false);
  const viewingMenuRef = useRef<HTMLDivElement>(null);
  useDismiss(isViewingOptionsOpen, useCallback(() => setIsViewingOptionsOpen(false), []), viewingMenuRef);
  const gridSettings = activeSetup?.gridSettings || { size: 30, snap: true, showGrid: false, unit: 'm', pixelsPerUnit: 30 };

  return (
            <div className="relative" ref={viewingMenuRef}>
              <button
                onClick={() => setIsViewingOptionsOpen(!isViewingOptionsOpen)}
                aria-expanded={isViewingOptionsOpen}
                aria-label="Viewing Options"
                title="Viewing options & category opacity"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  'border-transparent hover:bg-surface-hover text-ink-soft'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-sky-400" />
                <span className="whitespace-nowrap">View</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>

              {isViewingOptionsOpen && (
                <div
                  className={`absolute right-0 top-full mt-1.5 w-80 max-h-[calc(100vh-76px)] overflow-y-auto custom-scrollbar border rounded-xl shadow-2xl p-3 z-50 animate-in fade-in slide-in-from-top-1 space-y-3.5 ${
                    'bg-surface border-line text-ink'
                  }`}
                >
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-accent-ink">
                      Viewing & Opacity Controls
                    </span>
                    <button
                      onClick={() => setIsViewingOptionsOpen(false)}
                      title="Close viewing & opacity controls"
                      aria-label="Close viewing & opacity controls"
                      className="text-slate-400 hover:text-slate-200"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Toggles */}
                  <div className="space-y-2 text-xs">
                    {/* Grid toggle */}
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">Show Canvas Grid</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showGrid}
                        onChange={(e) => {
                          const val = e.target.checked;
                          updateDisplaySettings({ showGrid: val });
                          setGridSettings({ showGrid: val });
                        }}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>

                    {/* Snap to grid */}
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">Snap Objects to Grid</span>
                      <input
                        type="checkbox"
                        checked={gridSettings.snap}
                        onChange={(e) => setGridSettings({ snap: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>

                    {/* Derived planning warnings — off unless asked for */}
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">Show Planning Warnings</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showPlanningWarnings === true}
                        onChange={(e) => updateDisplaySettings({ showPlanningWarnings: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <p className={`text-[10px] -mt-1 mb-1 text-ink-muted`}>
                      Coverage gaps on the shot list and schedule health on the stripboard.
                    </p>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">Show Production Readiness</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showProductionReadiness === true}
                        onChange={(e) => updateDisplaySettings({ showProductionReadiness: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <p className={`text-[10px] -mt-1 mb-1 text-ink-muted`}>
                      Floating blocker and warning summary across production departments.
                    </p>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">Show Review Notes</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showReviewNotes === true}
                        onChange={(e) => updateDisplaySettings({ showReviewNotes: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <p className={`text-[10px] -mt-1 mb-1 text-ink-muted`}>
                      Floating review-threads button over the floor plan.
                    </p>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">Show Panel Explanations</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showPanelIntros === true}
                        onChange={(e) => updateDisplaySettings({ showPanelIntros: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <p className={`text-[10px] -mt-1 mb-1 text-ink-muted`}>
                      Per-tab intro strips explaining what each panel is for.
                    </p>

                    {/* Waypoint dialogue/action cues */}
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">Show Waypoint Cues / Dialogue</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showWaypointCues === true}
                        onChange={(e) => updateDisplaySettings({ showWaypointCues: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">Show Actor Speech Bubbles</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showSpeechBubbles === true}
                        onChange={(e) => updateDisplaySettings({ showSpeechBubbles: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>

                    {/* Lined script shot types (WS, CU...) */}
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">Show Shot Types (WS, CU...) in Script</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showShotSizeInScript !== false}
                        onChange={(e) => updateDisplaySettings({ showShotSizeInScript: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>

                    {/* Light Label Details Section */}
                    <div className="border-t pt-2 space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        Light Label Elements
                      </div>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Light Function / Role (Key, Fill...)</span>
                        <input
                          type="checkbox"
                          checked={displaySettings.showLightRoleLabels !== false}
                          onChange={(e) => updateDisplaySettings({ showLightRoleLabels: e.target.checked })}
                          className="rounded accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Fixture Name / Model</span>
                        <input
                          type="checkbox"
                          checked={displaySettings.showLightNameLabels !== false}
                          onChange={(e) => updateDisplaySettings({ showLightNameLabels: e.target.checked })}
                          className="rounded accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Color Temp (Kelvin)</span>
                        <input
                          type="checkbox"
                          checked={displaySettings.showLightKelvinLabels === true}
                          onChange={(e) => updateDisplaySettings({ showLightKelvinLabels: e.target.checked })}
                          className="rounded accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Dim Level (%)</span>
                        <input
                          type="checkbox"
                          checked={displaySettings.showLightIntensityLabels === true}
                          onChange={(e) => updateDisplaySettings({ showLightIntensityLabels: e.target.checked })}
                          className="rounded accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="border-t pt-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                          Workspaces shown
                        </div>
                        <p className="text-[10px] opacity-60 mt-0.5">Project presets are defaults—you can expose any module.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => PICKABLE_MODULES.forEach((module) => setModuleVisible(module.id, true))}
                        className="px-2 py-1 rounded-md bg-accent hover:bg-accent-hover text-white text-[10px] font-bold whitespace-nowrap"
                      >
                        Show all
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                      {MODULE_PICKER_GROUPS.map((group) => (
                        <section key={group.label}>
                          <div className="text-[10px] font-black uppercase tracking-[0.14em] opacity-40 mb-1">
                            {group.label}
                          </div>
                          {group.modules.map((module) => (
                            <label key={module.id} className="flex items-center gap-2 cursor-pointer text-[11px] min-w-0 py-0.5">
                              <input
                                type="checkbox"
                                checked={isModuleVisible(module.id)}
                                onChange={(event) => setModuleVisible(module.id, event.target.checked)}
                                className="rounded accent-sky-500 w-3.5 h-3.5 cursor-pointer flex-shrink-0"
                              />
                              <span className="truncate">{module.label}</span>
                            </label>
                          ))}
                        </section>
                      ))}
                    </div>
                  </div>

                  {/* Category Opacity Sliders */}
                  <div className="border-t pt-2.5 space-y-2.5">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Category Opacity Sliders
                    </div>

                    {OPACITY_CATEGORIES.map(({ key, label }) => {
                      const currentVal = Math.round(
                        (displaySettings.categoryOpacity?.[key] ?? 1.0) * 100
                      );
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium">
                            <span>{label}</span>
                            <span className="font-mono text-sky-400">{currentVal}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={currentVal}
                            onChange={(e) => {
                              const val = Number(e.target.value) / 100;
                              updateDisplaySettings({
                                categoryOpacity: {
                                  ...displaySettings.categoryOpacity,
                                  [key]: val,
                                },
                              });
                            }}
                            className="w-full accent-sky-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
  );
}
