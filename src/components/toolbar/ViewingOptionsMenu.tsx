import { useCallback, useRef, useState } from 'react';
import { ChevronDown, Eye } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import type { CategoryOpacitySettings } from '../../context/FloorPlanContext';
import { useDismiss } from '../common/useDismiss';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/**
 * The element categories with an opacity slider, keyed to the settings object
 * so a renamed field fails here rather than writing an opacity nothing reads.
 */
const OPACITY_CATEGORIES: Array<{ key: keyof CategoryOpacitySettings; labelKey: I18nKey }> = [
  { key: 'actors', labelKey: 'view.opacity.actors' },
  { key: 'cameras', labelKey: 'view.opacity.cameras' },
  { key: 'lights', labelKey: 'view.opacity.lights' },
  { key: 'props', labelKey: 'view.opacity.props' },
  { key: 'architecture', labelKey: 'view.opacity.architecture' },
  { key: 'shapes', labelKey: 'view.opacity.shapes' },
];
/** What the plan and the panels show: display toggles and opacity. */
export function ViewingOptionsMenu() {
  const { activeSetup, setGridSettings, displaySettings, updateDisplaySettings } = useFloorPlan();
  const { t } = useLanguage();
  const [isViewingOptionsOpen, setIsViewingOptionsOpen] = useState(false);
  const viewingMenuRef = useRef<HTMLDivElement>(null);
  useDismiss(isViewingOptionsOpen, useCallback(() => setIsViewingOptionsOpen(false), []), viewingMenuRef);
  const gridSettings = activeSetup?.gridSettings || { size: 30, snap: true, showGrid: false, unit: 'm', pixelsPerUnit: 30 };

  return (
            <div className="relative" ref={viewingMenuRef}>
              <button
                onClick={() => setIsViewingOptionsOpen(!isViewingOptionsOpen)}
                aria-expanded={isViewingOptionsOpen}
                aria-label={t('view.options')}
                title={t('view.optionsTitle')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  'border-transparent hover:bg-surface-hover text-ink-soft'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-sky-400" />
                <span className="whitespace-nowrap">{t('view.view')}</span>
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
                      {t('view.controls')}
                    </span>
                    <button
                      onClick={() => setIsViewingOptionsOpen(false)}
                      title={t('view.closeControls')}
                      aria-label={t('view.closeControls')}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Toggles */}
                  <div className="space-y-2 text-xs">
                    {/* Grid toggle */}
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">{t('view.showGrid')}</span>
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
                      <span className="font-semibold">{t('view.snapObjects')}</span>
                      <input
                        type="checkbox"
                        checked={gridSettings.snap}
                        onChange={(e) => setGridSettings({ snap: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>

                    {/* Derived planning warnings — off unless asked for */}
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">{t('view.showWarnings')}</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showPlanningWarnings === true}
                        onChange={(e) => updateDisplaySettings({ showPlanningWarnings: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <p className={`text-[10px] -mt-1 mb-1 text-ink-muted`}>
                      {t('view.warningsDesc')}
                    </p>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">{t('view.showReadiness')}</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showProductionReadiness === true}
                        onChange={(e) => updateDisplaySettings({ showProductionReadiness: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <p className={`text-[10px] -mt-1 mb-1 text-ink-muted`}>
                      {t('view.readinessDesc')}
                    </p>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">{t('view.showReviewNotes')}</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showReviewNotes === true}
                        onChange={(e) => updateDisplaySettings({ showReviewNotes: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <p className={`text-[10px] -mt-1 mb-1 text-ink-muted`}>
                      {t('view.reviewNotesDesc')}
                    </p>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">{t('view.showPanelExplanations')}</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showPanelIntros === true}
                        onChange={(e) => updateDisplaySettings({ showPanelIntros: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <p className={`text-[10px] -mt-1 mb-1 text-ink-muted`}>
                      {t('view.panelExplanationsDesc')}
                    </p>

                    {/* Waypoint dialogue/action cues */}
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">{t('view.showWaypointCues')}</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showWaypointCues === true}
                        onChange={(e) => updateDisplaySettings({ showWaypointCues: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">{t('view.showSpeechBubbles')}</span>
                      <input
                        type="checkbox"
                        checked={displaySettings.showSpeechBubbles === true}
                        onChange={(e) => updateDisplaySettings({ showSpeechBubbles: e.target.checked })}
                        className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
                      />
                    </label>

                    {/* Lined script shot types (WS, CU...) */}
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">{t('view.showShotTypes')}</span>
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
                        {t('view.lightLabelElements')}
                      </div>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>{t('view.lightRole')}</span>
                        <input
                          type="checkbox"
                          checked={displaySettings.showLightRoleLabels !== false}
                          onChange={(e) => updateDisplaySettings({ showLightRoleLabels: e.target.checked })}
                          className="rounded accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>{t('view.fixtureName')}</span>
                        <input
                          type="checkbox"
                          checked={displaySettings.showLightNameLabels !== false}
                          onChange={(e) => updateDisplaySettings({ showLightNameLabels: e.target.checked })}
                          className="rounded accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>{t('view.colorTemp')}</span>
                        <input
                          type="checkbox"
                          checked={displaySettings.showLightKelvinLabels === true}
                          onChange={(e) => updateDisplaySettings({ showLightKelvinLabels: e.target.checked })}
                          className="rounded accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>{t('view.dimLevel')}</span>
                        <input
                          type="checkbox"
                          checked={displaySettings.showLightIntensityLabels === true}
                          onChange={(e) => updateDisplaySettings({ showLightIntensityLabels: e.target.checked })}
                          className="rounded accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>

                  {/* {t('view.opacitySliders')} */}
                  <div className="border-t pt-2.5 space-y-2.5">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Category Opacity Sliders
                    </div>

                    {OPACITY_CATEGORIES.map(({ key, labelKey }) => {
                      const currentVal = Math.round(
                        (displaySettings.categoryOpacity?.[key] ?? 1.0) * 100
                      );
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium">
                            <span>{t(labelKey)}</span>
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
