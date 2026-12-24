import { describe, expect, it } from 'vitest';
import type { Project } from '../../types';
import { createProject } from '../../utils/projectLibrary';
import { cloneProjectWithNewIds } from '../clone';
import { setShotResultCommand } from '../commands/shotResults';
import { dailyProgressReport } from '../reports/dailyProgress';
import { dayShotProgress } from '../reports/dayProgress';

const scheduled = (): Project => {
  const project = createProject({ title: 'Day' });
  const setup = project.setups[0];
  return {
    ...project,
    scheduleBlocks: [{ id: 'b1', kind: 'setup', setupId: setup.id }],
    productionDays: [{ id: 'd1', name: 'Day 1', scheduleBlockIds: ['b1'] }],
  };
};

const report = (project: Project) => dailyProgressReport(project.productionDays![0], project.scheduleBlocks!, { setups: project.setups }, []);

describe('shot results on a shooting day', () => {
  it('ticks a shot done, keeps its status in step and reopens it', () => {
    const project = scheduled();
    const shotId = project.setups[0].shots[0].id;
    const done = setShotResultCommand(project, { dayId: 'd1', shotId, result: 'done' }).project;
    expect(done.setups[0].shots[0].status).toBe('taken');
    expect(dayShotProgress(done, done.productionDays![0])).toMatchObject({ total: 1, done: 1, skipped: 0 });
    expect(report(done).shotsCovered).toBe(1);
    expect(report(done).shotsNotShot).toEqual([]);

    const open = setShotResultCommand(done, { dayId: 'd1', shotId, result: null }).project;
    expect(open.setups[0].shots[0].status).toBe('planned');
    expect(dayShotProgress(open, open.productionDays![0]).done).toBe(0);
  });

  it('lists a skipped shot with its reason, and copies follow the new shot ids', () => {
    const project = scheduled();
    const shotId = project.setups[0].shots[0].id;
    const skipped = setShotResultCommand(project, { dayId: 'd1', shotId, result: 'skipped', reason: 'Rain' }).project;
    expect(report(skipped).shotsSkipped).toMatchObject([{ shotId, reason: 'Rain' }]);
    expect(report(skipped).shotsNotShot).toEqual([]);

    const copy = cloneProjectWithNewIds(skipped, { title: 'Copy' });
    expect(copy.productionDays![0].shotResults![0].shotId).toBe(copy.setups[0].shots[0].id);
    expect(copy.setups[0].shots[0].id).not.toBe(shotId);
  });
});
