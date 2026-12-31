/**
 * The prop element inspector.
 *
 * Lifted out of `InspectorPanel`, which held twelve of these in one switch and
 * had reached 4,600 lines because every new field was one more branch in a file
 * nobody could read end to end (AGENTS.md: one file per variant).
 *
 * Follows `LightInspector`: it reads what it needs from context directly rather
 * than taking a long prop list, since a twenty-prop list is only a copy of the
 * context with extra steps.
 */

import React, { useId } from 'react';
import type { PropElement } from '../../../types';
import { Compass, Tv } from 'lucide-react';
import { PROP_CATALOG, PROP_VARIANTS } from '../../../constants/presets';
import { RubricSection, WaypointListEditor } from '../shared/InspectorPrimitives';
import { NumberField } from '../shared/NumberField';
import { ImportedModelInspector } from './ImportedModelInspector';
import { createId } from '../../../domain/ids';
import { parseOption } from '../../../domain/optionValue';
import { useFloorPlan } from '../../../context/FloorPlanContext';
import { useLanguage } from '../../../i18n/LanguageContext';
import { catalogName } from '../../../i18n/catalogDisplay';
import type { I18nKey } from '../../../i18n/dictionary';

/** Prop catalog categories are domain values; only their display is translated. */
const CATEGORY_KEYS: Record<string, I18nKey> = {
  Living: 'category.living',
  'Dining & Office': 'category.diningOffice',
  Bedroom: 'category.bedroom',
  'Weapons & Explosives': 'category.weapons',
  'Documents & Hand Props': 'category.documentsHandProps',
  Vehicles: 'category.vehicles',
  Landscape: 'category.landscape',
  Generic: 'category.generic',
  'Concert & Stage': 'category.concertStage',
  'Broadcast & Production': 'category.broadcastProduction',
  'Studio & Stage': 'category.studioStage',
  Architecture: 'category.architecture',
  Indoor: 'category.indoor',
  Outdoor: 'category.outdoor',
};

interface PropInspectorProps {
  prop: PropElement;
  isLight: boolean;
}

/** Prop types whose 3D height is a real building height worth editing. */
const BUILDING_PROP_TYPES = new Set([
  'building', 'house', 'warehouse', 'shopfront', 'barn', 'greenhouse',
  'lighthouse', 'water_tower', 'chimney', 'dog_house',
]);

export const PropInspector: React.FC<PropInspectorProps> = ({ prop, isLight }) => {
  const { t, lang } = useLanguage();
  const fieldId = useId();
  const { activeSetup, updateElement, updateSetupMeta } = useFloorPlan();
  if (prop.propType === 'imported_model') {
    return <ImportedModelInspector prop={prop} isLight={isLight} />;
  }
  return (
    <div className="space-y-3 pt-1">
      <RubricSection
            persistKey="propinspector.prop-dimensions-type"
        title={t('inspector.propDimensionsType')}
        icon={<Tv className="w-3.5 h-3.5 text-purple-500" />}
        defaultOpen={true}
        isLight={isLight}
      >
        <div>
          <label htmlFor={`${fieldId}-prop-type-preset`} className="opacity-60 block mb-1">{t('inspector.propTypePreset')}</label>
          <select id={`${fieldId}-prop-type-preset`}
            value={prop.propType}
            onChange={(e) => {
              const info = PROP_CATALOG.find((p) => p.type === e.target.value);
              updateElement(prop.id, {
                propType: parseOption(
                  PROP_CATALOG.map((p) => p.type),
                  e.target.value,
                  prop.propType,
                ),
                width: info?.defaultWidth ?? prop.width,
                height: info?.defaultHeight ?? prop.height,
                color: info?.defaultColor ?? prop.color,
              });
            }}
            className={`w-full border rounded-lg p-2 ${
              'bg-field text-ink border-line-strong'
            }`}
          >
            {PROP_CATALOG.map((p) => (
              <option key={p.type} value={p.type}>
                {catalogName(t, lang, 'prop', p.type, p.name)} ({CATEGORY_KEYS[p.category] ? t(CATEGORY_KEYS[p.category]) : p.category})
              </option>
            ))}
          </select>
        </div>

        {(PROP_VARIANTS[prop.propType]?.length ?? 0) > 0 && (
          <div>
            <label htmlFor={`${fieldId}-prop-variant`} className="opacity-60 block mb-1">{t('inspector.variant')}</label>
            <select id={`${fieldId}-prop-variant`} value={prop.variant ?? ''} onChange={(e) => updateElement(prop.id, { variant: e.target.value || undefined })} className="w-full border rounded-lg p-2 bg-field text-ink border-line-strong">
              <option value="">—</option>
              {PROP_VARIANTS[prop.propType]!.map((v) => <option key={v} value={v}>{t(`variant.${v}` as never)}</option>)}
            </select>
          </div>
        )}

        {/* Quick Scale Presets */}
        <div>
          <div className="flex justify-between items-center text-[10px] font-bold uppercase opacity-60 mb-1">
            <span>{t('inspector.quickScaleFactor')}</span>
            <span className="font-mono text-accent-ink">
              {Math.round((prop.width / (PROP_CATALOG.find((p) => p.type === prop.propType)?.defaultWidth || 100)) * 100)}%
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1 text-[10px] font-mono">
            {[
              { label: '25%', factor: 0.25 },
              { label: '50%', factor: 0.5 },
              { label: '75%', factor: 0.75 },
              { label: '100%', factor: 1.0 },
              { label: '150%', factor: 1.5 },
            ].map(({ label, factor }) => {
              const base = PROP_CATALOG.find((p) => p.type === prop.propType) || { defaultWidth: 100, defaultHeight: 100 };
              const targetW = Math.round(base.defaultWidth * factor);
              const targetH = Math.round(base.defaultHeight * factor);
              const isCurrent = Math.abs(prop.width - targetW) < 4;

              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => updateElement(prop.id, { width: targetW, height: targetH })}
                  className={`py-1 rounded border font-bold transition-colors ${
                    isCurrent
                      ? 'bg-sky-500 text-white border-sky-600 shadow-xs'
                      : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={`${fieldId}-width-px`} className="opacity-60 block mb-1">{t('inspector.widthPx')}</label>
            <NumberField id={`${fieldId}-width-px`}
              min={5}
              max={3000}
              value={prop.width}
              onCommit={(width) => updateElement(prop.id, { width })}
              className={`w-full border rounded p-1 font-mono ${
                'bg-field text-ink border-line-strong'
              }`}
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-height-px`} className="opacity-60 block mb-1">{t('inspector.heightPx')}</label>
            <NumberField id={`${fieldId}-height-px`}
              min={5}
              max={3000}
              value={prop.height}
              onCommit={(height) => updateElement(prop.id, { height })}
              className={`w-full border rounded p-1 font-mono ${
                'bg-field text-ink border-line-strong'
              }`}
            />
          </div>
        </div>

        {(BUILDING_PROP_TYPES.has(prop.propType) || prop.height3dM !== undefined || prop.floors !== undefined) && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`${fieldId}-height-3d-m`} className="opacity-60 block mb-1">{t('inspector.height3dM')}</label>
              <NumberField id={`${fieldId}-height-3d-m`}
                allowEmpty
                min={0.1}
                max={1000}
                step="any"
                value={prop.height3dM}
                placeholder="—"
                title={t('inspector.height3dHint')}
                onCommit={(height3dM) => updateElement(prop.id, { height3dM })}
                className="w-full border rounded p-1 font-mono bg-field text-ink border-line-strong"
              />
              <p className="text-[11px] opacity-60 mt-1">{t('inspector.height3dHint')}</p>
            </div>
            <div>
              <label htmlFor={`${fieldId}-floors`} className="opacity-60 block mb-1">{t('inspector.floors')}</label>
              <NumberField id={`${fieldId}-floors`}
                allowEmpty
                integer
                min={1}
                max={200}
                value={prop.floors}
                placeholder="—"
                title={t('inspector.floorsHint')}
                onCommit={(floors) => updateElement(prop.id, { floors })}
                className="w-full border rounded p-1 font-mono bg-field text-ink border-line-strong"
              />
              <p className="text-[11px] opacity-60 mt-1">{t('inspector.floorsHint')}</p>
            </div>
          </div>
        )}

        {/* Prop Opacity Slider */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="opacity-60">{t('inspector.opacity')}</span>
            <span className="font-mono text-purple-400 font-bold">
              {Math.round((prop.opacity ?? 1) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            step={5}
            value={Math.round((prop.opacity ?? 1) * 100)}
            onChange={(e) => updateElement(prop.id, { opacity: Number(e.target.value) / 100 })}
            className="w-full accent-purple-500 cursor-pointer h-1.5"
          />
        </div>

        {/* Color / Material Tint */}
        <div>
          <span id={`${fieldId}-color-material-tint-group`} className="opacity-60 block mb-1">{t('inspector.colorMaterialTint')}</span>
          <div role="group" aria-labelledby={`${fieldId}-color-material-tint-group`} className="flex items-center gap-2">
            <input
              type="color"
              value={prop.color || '#475569'}
              onChange={(e) => updateElement(prop.id, { color: e.target.value })}
              className="w-8 h-8 rounded border cursor-pointer flex-shrink-0"
            />
            <input
              type="text"
              value={prop.color || '#475569'}
              onChange={(e) => updateElement(prop.id, { color: e.target.value })}
              className={`flex-1 border rounded p-1 font-mono text-xs ${
                'bg-field text-ink border-line-strong'
              }`}
            />
          </div>
        </div>
      </RubricSection>

      {/* Waypoints & Movement (cars / props that move during a shot) */}
      {(() => {
        const nextBeat = Math.max(2, ...(prop.path || []).map((wp) => wp.beat + 1));
        const handleAddPropWp = () => {
          const existingPath = prop.path || [];
          const lastPoint = existingPath.length > 0
            ? existingPath[existingPath.length - 1]
            : { x: prop.x, y: prop.y, rotation: prop.rotation || 0 };
          const angleRad = ((lastPoint.rotation || 0) * Math.PI) / 180;
          const offsetDist = 70;
          const newWp = {
            id: createId('wp'),
            x: Math.round(lastPoint.x + Math.cos(angleRad) * offsetDist),
            y: Math.round(lastPoint.y + Math.sin(angleRad) * offsetDist),
            rotation: lastPoint.rotation || 0,
            beat: nextBeat,
            dialogueCue: '',
          };
          updateElement(prop.id, { path: [...existingPath, newWp] });
          if (nextBeat > (activeSetup.totalBeats || 1)) {
            updateSetupMeta({ totalBeats: nextBeat });
          }
        };

        return (
          <RubricSection
            persistKey="propinspector.waypoints-trajectory"
            title={t('inspector.waypointsTrajectory')}
            icon={<Compass className="w-3.5 h-3.5 text-purple-500" />}
            defaultOpen={true}
            isLight={isLight}
            headerRight={
              <button
                type="button"
                title={t('inspector.addMovementWaypointBeatBeat', { beat: nextBeat })}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleAddPropWp();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                }}
                className="px-2 py-0.5 text-[10px] font-bold rounded bg-purple-600 hover:bg-purple-700 active:scale-95 text-white transition-all cursor-pointer select-none"
              >
                {t('inspector.waypoint')}
              </button>
            }
          >
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                handleAddPropWp();
              }}
              onClick={(e) => {
                e.stopPropagation();
              }}
              className={`w-full py-2 border rounded-lg text-xs font-semibold cursor-pointer select-none active:scale-[0.98] transition-transform ${
                'bg-purple-50 dark:bg-slate-800 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-slate-700 hover:bg-purple-100 dark:hover:bg-slate-700'
              }`}
            >
              {t('inspector.addPropWaypointBeatBeat', { beat: nextBeat })}
            </button>

            <WaypointListEditor
              elementId={prop.id}
              path={prop.path || []}
              baseRotation={prop.rotation}
              accentClass="text-purple-500"
              isLight={isLight}
            />
          </RubricSection>
        );
      })()}
    </div>
  );
};
