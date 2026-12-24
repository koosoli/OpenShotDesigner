import type { Project, ShotStatus } from '../../types';
import { withShotResult } from '../reports/dayProgress';
import type { ShotDayResult } from '../scheduling';
import type { CommandResult } from './types';
import { commandTimestamp } from './types';

export interface SetShotResultInput {
  dayId: string;
  shotId: string;
  /** Null clears the tick. */
  result: ShotDayResult['result'] | null;
  reason?: string;
}

/** Ticks a shot on a day and keeps the shot's own status in step, as one undo step. */
export const setShotResultCommand = (project: Project, input: SetShotResultInput): CommandResult => {
  const meta = {
    type: 'setShotResult',
    timestamp: commandTimestamp(),
    description: input.result === 'done' ? 'Tick shot done' : input.result === 'skipped' ? 'Skip shot' : 'Reopen shot',
  };
  const status = (current: ShotStatus): ShotStatus => {
    if (current === 'omitted') return current;
    if (input.result === 'done') return 'taken';
    return current === 'taken' ? 'planned' : current;
  };
  return {
    project: {
      ...project,
      productionDays: project.productionDays?.map((day) => (day.id === input.dayId
        ? { ...day, shotResults: withShotResult(day.shotResults ?? [], input.shotId, input.result, input.reason) }
        : day)),
      setups: project.setups.map((setup) => (setup.shots.some((shot) => shot.id === input.shotId)
        ? { ...setup, shots: setup.shots.map((shot) => (shot.id === input.shotId ? { ...shot, status: status(shot.status) } : shot)) }
        : setup)),
    },
    meta,
  };
};
