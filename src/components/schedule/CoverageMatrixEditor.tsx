import React, { useMemo, useState } from 'react';
import { PanelTitle } from '../common/PanelHeader';
import { Clapperboard, Plus, Trash2, Users } from 'lucide-react';
import { setCoverageMatrixCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import {
  addCustomCoverageRow,
  emptyCoverageMatrix,
  registerCoverageCamera,
  removeCoverageColumn,
  removeCoverageRow,
  renameCoverageRow,
  setCoverageCell,
  type CoverageMatrix,
} from '../../domain/scheduling';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { cameraColumnDisplay } from './displayLabels';

/**
 * Multi-camera coverage matrix editor (plan §15.3): rows plan what each
 * camera is responsible for at every moment. Rows follow the run-of-show cue
 * list when one exists, and manual rows can be added freely — coverage works
 * without a screenplay or cue sheet (plan rule 1).
 */
export const CoverageMatrixEditor: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand, activeSetup } = useFloorPlan();
  const { theme } = useWorkspaceUI();
  const isLight = theme === 'light';

  const [newCamera, setNewCamera] = useState('');
  const [newRowLabel, setNewRowLabel] = useState('');

  const matrix: CoverageMatrix = project.coverageMatrix ?? emptyCoverageMatrix();
  const cues = useMemo(() => project.runOfShowCues ?? [], [project.runOfShowCues]);
  const shots = useMemo(
    () => project.setups.flatMap((setup) => setup.shots),
    [project.setups],
  );

  /** Camera columns: registered columns plus labels found on the active scene. */
  const cameraLabels = useMemo(
    () => [
      ...new Set([
        ...matrix.cameraIds,
        ...activeSetup.elements
          .filter((el) => el.type === 'camera')
          .map((el) => (el as { cameraLabel?: string }).cameraLabel || el.name)
          .filter(Boolean),
      ]),
    ],
    [matrix.cameraIds, activeSetup.elements]
  );

  /**
   * Ordered rows: project shots first, then run-of-show cues (in cue order),
   * then manual rows in their stored order. A shot's real production number
   * stays visible instead of forcing the operator to repeat it in free text.
   */
  const rows = useMemo(() => {
    const cueById = new Map(cues.map((cue) => [cue.id, cue] as const));
    const shotById = new Map(shots.map((shot) => [shot.id, shot] as const));
    const shotRows = shots.map((shot) => ({
      key: shot.id,
      label: shot.name,
      shotNumber: shot.shotNumber,
      kind: 'shot' as const,
    }));
    const cueRows = cues.map((cue) => ({ key: cue.id, label: cue.label, kind: 'cue' as const }));
    const manualRows = matrix.rowKeys
      .filter((key) => !cueById.has(key) && !shotById.has(key))
      .map((key) => ({
        key,
        label: matrix.rowLabels?.[key]?.trim() || t('schedule.untitledRow'),
        kind: 'manual' as const,
      }));
    return [...shotRows, ...cueRows, ...manualRows];
  }, [cues, shots, matrix.rowKeys, matrix.rowLabels, t]);

  const update = (next: CoverageMatrix) => runCommand(setCoverageMatrixCommand, { matrix: next }, { domain: 'schedule' });

  const addCamera = () => {
    const id = newCamera.trim();
    if (!id || cameraLabels.includes(id)) return;
    update(registerCoverageCamera(matrix, id));
    setNewCamera('');
  };

  const addRow = () => {
    const label = newRowLabel.trim();
    if (!label) return;
    const { matrix: next } = addCustomCoverageRow(matrix, label);
    update(next);
    setNewRowLabel('');
  };

  const mutedText = 'text-ink-muted';
  const inputClass = `min-h-[36px] px-2 py-1 rounded-lg border text-xs w-full transition-colors ${
    isLight
      ? 'bg-white border-slate-300 text-slate-800 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500'
      : 'bg-slate-950 border-slate-700 text-slate-100 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500'
  }`;
  const cellInputClass = `w-full min-w-[96px] rounded border px-1.5 py-1 text-[11px] ${
    'border-line-strong bg-field text-ink focus:border-sky-500'
  }`;
  const primaryBtnClass =
    'flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors flex-shrink-0 disabled:opacity-40 bg-accent hover:bg-accent-hover text-white';

  return (
    <div className={`h-full overflow-y-auto p-3 space-y-3 select-none bg-surface`}>
      <div className={`flex items-center justify-between pb-2 border-b border-line`}>
        <PanelTitle
          icon={<Users />}
          title={t('schedule.coverageMatrix')}
          subtitle={t('schedule.eachCameraSJobPerMomentAlongside')}
        />
        <span className="text-[10px] font-mono text-ink-muted">
          {t('schedule.camsCamsShotsShotsRowsRows', { cams: cameraLabels.length, shots: shots.length, rows: rows.length })}
        </span>
      </div>

      {/* Camera columns */}
      <div className="flex items-end gap-1.5 flex-wrap">
        <label className="flex flex-col gap-1 w-44">
          <span className={`text-[10px] font-medium ${mutedText}`}>{t('schedule.cameraNameLabel')}</span>
          <input
            value={newCamera}
            onChange={(event) => setNewCamera(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && addCamera()}
            placeholder={t('schedule.aBDroneJib')}
            aria-label={t('schedule.newCameraColumn')}
            className={inputClass}
          />
        </label>
        <button onClick={addCamera} disabled={!newCamera.trim()} className={primaryBtnClass}>
          <Plus className="w-3.5 h-3.5" /> {t('schedule.column')}
        </button>
        {activeSetup.elements.some((el) => el.type === 'camera') && (
          <p className={`text-[10px] max-w-[240px] leading-snug ${mutedText}`}>
            {t('schedule.camerasPlacedOnTheActiveSceneAre')}
          </p>
        )}
      </div>

      {cameraLabels.length === 0 ? (
        <div className={`rounded-xl border-2 border-dashed p-6 text-center border-line-strong bg-surface-sunken`}>
          <Clapperboard className="w-8 h-8 mx-auto mb-2 opacity-40 text-accent-ink" />
          <p className="text-xs font-bold">{t('schedule.addYourFirstCameraColumnAbove')}</p>
          <p className={`mt-1 text-[10px] ${mutedText}`}>{t('schedule.columnsAreCamerasRowsAreMomentsCues')}</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto custom-scrollbar rounded-lg border">
            <table className="text-[11px] border-collapse min-w-full">
              <thead>
                <tr className={'bg-surface-sunken'}>
                  <th className={`px-2 py-1.5 text-left sticky left-0 z-10 bg-surface-sunken text-ink-muted`}>{t('schedule.moment')}</th>
                  {cameraLabels.map((cam) => (
                    <th key={cam} className="px-1.5 py-1 min-w-[120px]">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        {cameraColumnDisplay(t, cam)}
                        {matrix.cameraIds.includes(cam) && (
                          <button
                            onClick={() => update(removeCoverageColumn(matrix, cam))}
                            title={t('schedule.removeColumnCam', { cam: cameraColumnDisplay(t, cam) })}
                            aria-label={t('schedule.removeColumnCam', { cam: cameraColumnDisplay(t, cam) })}
                            className="p-0.5 rounded hover:bg-red-500/20 text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={cameraLabels.length + 1} className={`px-3 py-6 text-center ${mutedText}`}>
                      {t('schedule.noRowsYetAddRunOfShow')}
                    </td>
                  </tr>
                )}
                {rows.map((row) => (
                  <tr key={row.key} className={`border-t border-line`}>
                    <td className={`px-2 py-1 whitespace-nowrap sticky left-0 z-10 bg-surface`}>
                      {row.kind === 'manual' ? (
                        <span className="inline-flex items-center gap-1.5">
                          <input
                            value={matrix.rowLabels?.[row.key] ?? ''}
                            onChange={(event) => update(renameCoverageRow(matrix, row.key, event.target.value))}
                            placeholder={t('schedule.rowName')}
                            aria-label={t('schedule.rowName')}
                            className={`${cellInputClass} !w-36`}
                          />
                          <button
                            onClick={() => update(removeCoverageRow(matrix, row.key))}
                            title={t('schedule.removeRow')}
                            aria-label={t('schedule.removeRow')}
                            className="p-1 rounded hover:bg-red-500/20 text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ) : row.kind === 'shot' ? (
                        <span className={`inline-flex items-center gap-1.5 font-medium text-ink-soft`} title={t('schedule.shotShotLabel', { shot: row.shotNumber, label: row.label })}>
                          <span className="px-1 py-0.5 rounded text-[10px] uppercase font-black bg-violet-500/15 text-violet-600 dark:text-violet-300">{t('schedule.shot')}</span>
                          <span className="font-mono font-black text-violet-600 dark:text-violet-300">{row.shotNumber || '—'}</span>
                          <span className="max-w-48 truncate">{row.label}</span>
                        </span>
                      ) : (
                        <span className={`font-medium text-ink-soft`} title={row.label}>
                          <span className="mr-1.5 px-1 py-0.5 rounded text-[10px] uppercase font-black align-middle bg-accent-soft text-accent-ink">{t('schedule.cue')}</span>
                          {row.label}
                        </span>
                      )}
                    </td>
                    {cameraLabels.map((cam) => (
                      <td key={cam} className="px-0.5 py-0.5">
                        <input
                          value={matrix.cells[row.key]?.[cam] ?? ''}
                          onChange={(event) => update(setCoverageCell(matrix, row.key, cam, event.target.value))}
                          placeholder="—"
                          aria-label={`${row.label} — ${cameraColumnDisplay(t, cam)}`}
                          className={cellInputClass}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Manual rows work without run-of-show cues (rule 1). */}
          <div className="flex items-end gap-1.5 flex-wrap">
            <label className="flex flex-col gap-1 w-56">
              <span className={`text-[10px] font-medium ${mutedText}`}>{t('schedule.newRowMoment')}</span>
              <input
                value={newRowLabel}
                onChange={(event) => setNewRowLabel(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && addRow()}
                placeholder={t('schedule.soundcheckSingerMCUHalftime')}
                aria-label={t('schedule.newCoverageRow')}
                className={inputClass}
              />
            </label>
            <button onClick={addRow} disabled={!newRowLabel.trim()} className={primaryBtnClass}>
              <Plus className="w-3.5 h-3.5" /> {t('schedule.row')}
            </button>
          </div>
          <p className={`text-[10px] ${mutedText}`}>
            {t('schedule.rowsFollowYourRunOfShowCues')}
          </p>
        </>
      )}
    </div>
  );
};
