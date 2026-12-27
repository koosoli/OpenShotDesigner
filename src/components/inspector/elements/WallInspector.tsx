/**
 * The wall element inspector.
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
import type { WallElement } from '../../../types';
import { DoorClosed, AppWindow, Square } from 'lucide-react';
import { RubricSection } from '../shared/InspectorPrimitives';
import { resizeWallToLength, wallAxis } from '../../../domain/plan/wallDimensions';
import { getWallPreviewHeightMm, isValidWallHeightMm } from '../../../domain/plan/planArchitecture';
import { convertLength } from '../../../domain/units';
import { useFloorPlan } from '../../../context/FloorPlanContext';
import { useLanguage } from '../../../i18n/LanguageContext';

interface WallInspectorProps {
  wall: WallElement;
  isLight: boolean;
}

export const WallInspector: React.FC<WallInspectorProps> = ({ wall, isLight }) => {
  const { t } = useLanguage();
  const fieldId = useId();
  const { activeSetup, updateElement, insertDoorInWall, insertWindowInWall } = useFloorPlan();
  const grid = activeSetup.gridSettings;
  const wallLen = wallAxis(wall).length;
  const calibrated = Number.isFinite(grid.pixelsPerUnit) && grid.pixelsPerUnit > 0;
  const displayLength = calibrated ? Number((wallLen / grid.pixelsPerUnit).toFixed(4)) : undefined;
  const displayHeight = Number(convertLength(getWallPreviewHeightMm(wall), 'mm', grid.unit).toFixed(4));
  return (
    <div className="space-y-3 pt-1">
      <RubricSection
            persistKey="wallinspector.wall-dimensions-inserts"
        title={t('inspector.wallDimensionsInserts')}
        icon={<Square className="w-3.5 h-3.5 text-slate-400" />}
        badge={
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-500/10 font-bold">
            {calibrated ? `${displayLength} ${grid.unit}` : t('inspector.unknown')}
          </span>
        }
        defaultOpen={true}
        isLight={isLight}
      >
        <div>
          <label htmlFor={`${fieldId}-length`} className="opacity-60 block mb-1">{t('inspector.wallLengthUnit', { unit: grid.unit })}</label>
          <input
            id={`${fieldId}-length`}
            key={`${wall.id}-${grid.unit}-${displayLength}`}
            type="number"
            step="any"
            min={0}
            defaultValue={displayLength}
            disabled={!calibrated}
            onBlur={(event) => {
              const input = event.currentTarget;
              const length = input.valueAsNumber;
              if (length === displayLength) return;
              const resized = resizeWallToLength(wall, grid, length);
              if (resized) updateElement(wall.id, resized);
              else input.value = displayLength?.toString() ?? '';
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === 'Escape') {
                event.stopPropagation();
                if (event.key === 'Escape') event.currentTarget.value = displayLength?.toString() ?? '';
                event.currentTarget.blur();
              }
            }}
            className={`w-full border rounded p-1.5 font-mono text-xs ${
              isLight ? 'bg-white text-slate-800 border-slate-300' : 'bg-slate-950 text-slate-200 border-slate-700'
            }`}
          />
        </div>

        <div>
          <label htmlFor={`${fieldId}-height`} className="opacity-60 block mb-1">{t('inspector.wallHeightUnit', { unit: grid.unit })}</label>
          <input
            id={`${fieldId}-height`}
            key={`${wall.id}-${grid.unit}-${displayHeight}`}
            type="number"
            step="any"
            min={0}
            defaultValue={displayHeight}
            onBlur={(event) => {
              const input = event.currentTarget;
              if (input.valueAsNumber === displayHeight) return;
              const heightMm = convertLength(input.valueAsNumber, grid.unit, 'mm');
              if (isValidWallHeightMm(heightMm)) updateElement(wall.id, { heightMm });
              else input.value = String(displayHeight);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== 'Escape') return;
              event.stopPropagation();
              if (event.key === 'Escape') event.currentTarget.value = String(displayHeight);
              event.currentTarget.blur();
            }}
            className="w-full border rounded p-1.5 font-mono text-xs bg-field text-ink border-line-strong"
          />
        </div>

        <div>
          <label htmlFor={`${fieldId}-thickness-px`} className="opacity-60 block mb-1">{t('inspector.thicknessPx')}</label>
          <input id={`${fieldId}-thickness-px`}
            type="number"
            min={4}
            max={40}
            value={wall.thickness || 12}
            onChange={(e) => updateElement(wall.id, { thickness: Number(e.target.value) })}
            className={`w-full border rounded p-1.5 font-mono text-xs ${
              'bg-field text-ink border-line-strong'
            }`}
          />
        </div>

        {/* Quick Snap Insert Door / Window Buttons */}
        <div className="pt-2 space-y-2 border-t border-slate-200/60 dark:border-slate-700/50">
          <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 block">
            {t('inspector.quickWallInsertions')}
          </span>
          <button
            onClick={() => insertDoorInWall(wall.id)}
            className="w-full flex items-center justify-center gap-2 py-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 border border-amber-500/40 rounded-lg text-xs font-semibold transition-colors"
          >
            <DoorClosed className="w-4 h-4 text-warn" />
            <span>{t('inspector.snapDoorOntoThisWall')}</span>
          </button>
          <button
            onClick={() => insertWindowInWall(wall.id)}
            className="w-full flex items-center justify-center gap-2 py-2 bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 border border-sky-500/40 rounded-lg text-xs font-semibold transition-colors"
          >
            <AppWindow className="w-4 h-4 text-accent-ink" />
            <span>{t('inspector.snapWindowOntoThisWall')}</span>
          </button>
        </div>
      </RubricSection>
    </div>
  );
};
