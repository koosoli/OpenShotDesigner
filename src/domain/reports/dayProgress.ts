/**
 * Live progress of a shooting day, for the call sheet and on-set mode. A shot
 * is done when it is ticked done or has a good take; skipped when ticked
 * skipped. An explicit tick wins over the take log.
 */
import type { Project } from '../../types';
import { dayChecklist } from '../continuity';
import type { ProductionDay, ShotDayResult } from '../scheduling';

export const SKIP_REASONS = ['Rain', 'Weather', 'Ran out of time', 'Lost light', 'Cast unavailable', 'Location', 'Equipment'] as const;

export type DayShotState = 'open' | 'done' | 'skipped';

export interface DayShot {
  shotId: string;
  shotNumber: string;
  name: string;
  sceneNumber: string;
  state: DayShotState;
  reason?: string;
}

/** "1/3 (Rain), 1/4" for report lines. */
export const skippedShotsText = (shots: ReadonlyArray<{ shotNumber?: string; name?: string; reason?: string }>): string =>
  shots.map((shot) => `${shot.shotNumber || shot.name || 'Shot'}${shot.reason ? ` (${shot.reason})` : ''}`).join(', ');

export interface ProgressCounts { total: number; done: number; skipped: number }

export interface DayProgress extends ProgressCounts {
  shots: DayShot[];
  scenes: Array<ProgressCounts & { sceneNumber: string }>;
}

const countOf = (shots: readonly DayShot[]): ProgressCounts => ({
  total: shots.length,
  done: shots.filter((shot) => shot.state === 'done').length,
  skipped: shots.filter((shot) => shot.state === 'skipped').length,
});

export const dayShotProgress = (project: Project, day: ProductionDay): DayProgress => {
  const checklist = dayChecklist(
    day.scheduleBlockIds,
    project.scheduleBlocks ?? [],
    { setups: project.setups, scriptScenes: project.scriptScenes },
    project.takes ?? [],
    day.id,
  );
  const results = new Map((day.shotResults ?? []).map((entry) => [entry.shotId, entry]));
  const shots = checklist.planned.map((entry): DayShot => {
    const result = results.get(entry.shotId);
    return {
      shotId: entry.shotId,
      shotNumber: entry.shotNumber ?? '',
      name: entry.name ?? '',
      sceneNumber: entry.sceneNumber ?? '',
      state: result?.result ?? (entry.covered ? 'done' : 'open'),
      ...(result?.reason ? { reason: result.reason } : {}),
    };
  });
  const sceneNumbers = [...new Set(shots.map((shot) => shot.sceneNumber))];
  return {
    ...countOf(shots),
    shots,
    scenes: sceneNumbers.map((sceneNumber) => ({
      sceneNumber,
      ...countOf(shots.filter((shot) => shot.sceneNumber === sceneNumber)),
    })),
  };
};

/** The day's results with one shot set, or cleared when `result` is null. */
export const withShotResult = (
  results: readonly ShotDayResult[],
  shotId: string,
  result: ShotDayResult['result'] | null,
  reason?: string,
): ShotDayResult[] => [
  ...results.filter((entry) => entry.shotId !== shotId),
  ...(result ? [{ shotId, result, ...(reason?.trim() ? { reason: reason.trim() } : {}) }] : []),
];
