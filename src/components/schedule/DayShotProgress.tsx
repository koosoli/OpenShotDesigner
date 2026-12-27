import React, { useMemo } from 'react';
import { Check, ClipboardCheck, SkipForward } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { setShotResultCommand } from '../../domain/commands/shotResults';
import { dayShotProgress, SKIP_REASONS, type ProgressCounts } from '../../domain/reports/dayProgress';
import type { ProductionDay } from '../../domain/scheduling';
import { useLanguage } from '../../i18n/LanguageContext';
import { SKIP_REASON_KEYS } from './displayLabels';

const Bar: React.FC<ProgressCounts & { label: string }> = ({ total, done, skipped, label }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="flex h-2 overflow-hidden rounded-full bg-surface-muted">
    <div className="bg-emerald-500" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
    <div className="bg-amber-500" style={{ width: `${total ? (skipped / total) * 100 : 0}%` }} />
  </div>
);

/** Tick the day's shots done or skipped, with a progress bar for the day and each scene. */
export const DayShotProgress: React.FC<{ day: ProductionDay; onOpenReport?: () => void }> = ({ day, onOpenReport }) => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const progress = useMemo(() => dayShotProgress(project, day), [project, day]);
  const set = (shotId: string, result: 'done' | 'skipped' | null, reason?: string) =>
    runCommand(setShotResultCommand, { dayId: day.id, shotId, result, reason }, { domain: 'schedule' });

  return (
    <section aria-label={t('schedule.shotProgress')} className="mb-3 rounded-xl border border-line-strong bg-surface p-3 space-y-2 text-xs text-ink">
      <div className="flex items-center justify-between gap-2">
        <strong>{t('schedule.shotsToday')}</strong>
        <span className="font-mono text-[11px] text-ink-muted">
          {t('schedule.doneOfTotalDone', { done: progress.done, total: progress.total })}{progress.skipped ? t('schedule.countSkipped', { count: progress.skipped }) : ''}
        </span>
        {onOpenReport && (
          <button type="button" onClick={onOpenReport} className="h-7 px-2 rounded-md border border-line-strong text-[11px] font-semibold flex items-center gap-1 hover:bg-surface-hover">
            <ClipboardCheck className="w-3.5 h-3.5" /> {t('schedule.wrapReport')}
          </button>
        )}
      </div>
      <Bar {...progress} label={t('schedule.dayProgress')} />
      {progress.total === 0 && <p className="text-[11px] text-ink-muted">{t('schedule.putSceneSetupOrShotStripsOn')}</p>}
      {progress.scenes.map((scene) => (
        <details key={scene.sceneNumber} open={scene.done + scene.skipped < scene.total}>
          <summary className="cursor-pointer text-[11px] font-bold">
            {t('script.scene')} {scene.sceneNumber || '—'} · {scene.done}/{scene.total}
          </summary>
          <div className="my-1"><Bar {...scene} label={t('schedule.sceneSceneProgress', { scene: scene.sceneNumber })} /></div>
          <ul className="space-y-1">
            {progress.shots.filter((shot) => shot.sceneNumber === scene.sceneNumber).map((shot) => (
              <li key={shot.shotId} className="flex flex-wrap items-center gap-1.5">
                <span className={`flex-1 min-w-[8rem] truncate ${shot.state === 'open' ? '' : 'text-ink-muted'} ${shot.state === 'skipped' ? 'line-through' : ''}`}>
                  <b className="font-mono">{shot.shotNumber}</b> {shot.name}
                </span>
                {shot.state === 'skipped' && (
                  <input
                    list={`skip-reasons-${day.id}`}
                    value={shot.reason ?? ''}
                    onChange={(event) => set(shot.shotId, 'skipped', event.target.value)}
                    placeholder={t('schedule.reasonEGRain')}
                    aria-label={t('schedule.whyShotShotWasSkipped', { shot: shot.shotNumber })}
                    className="w-36 rounded border border-line-strong bg-field px-1.5 py-1 text-[11px]"
                  />
                )}
                <button type="button" aria-pressed={shot.state === 'done'} aria-label={t('schedule.doneShotShot', { shot: shot.shotNumber })} onClick={() => set(shot.shotId, shot.state === 'done' ? null : 'done')}
                  className={`h-7 px-2 rounded-md border font-semibold flex items-center gap-1 ${shot.state === 'done' ? 'bg-emerald-700 border-emerald-700 text-white' : 'border-line-strong hover:bg-surface-hover'}`}>
                  <Check className="w-3.5 h-3.5" /> {t('start.done')}
                </button>
                <button type="button" aria-pressed={shot.state === 'skipped'} aria-label={t('schedule.skippedShotShot', { shot: shot.shotNumber })} onClick={() => set(shot.shotId, shot.state === 'skipped' ? null : 'skipped')}
                  className={`h-7 px-2 rounded-md border font-semibold flex items-center gap-1 ${shot.state === 'skipped' ? 'bg-amber-500 border-amber-500 text-amber-950' : 'border-line-strong hover:bg-surface-hover'}`}>
                  <SkipForward className="w-3.5 h-3.5" /> {t('schedule.skip')}
                </button>
              </li>
            ))}
          </ul>
        </details>
      ))}
      <datalist id={`skip-reasons-${day.id}`}>{SKIP_REASONS.map((reason) => <option key={reason} value={reason} label={SKIP_REASON_KEYS[reason] ? t(SKIP_REASON_KEYS[reason]) : reason} />)}</datalist>
    </section>
  );
};
