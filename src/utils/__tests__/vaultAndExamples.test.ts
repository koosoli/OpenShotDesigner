import { beforeEach, describe, expect, it } from 'vitest';
import { migrateProject } from '../../domain/migrations';
import { validateProject } from '../../domain/validation/project';
import { buildExampleProject } from '../exampleProjects';
import { createProject } from '../projectLibrary';
import {
  DAILY_BACKUPS_KEPT, listDailyBackups, listTrash, maybeWriteDailyBackup, moveToTrash, TRASH_KEPT_DAYS,
} from '../projectVault';

describe('daily backups and recently deleted', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the first copy of each day, capped', async () => {
    const project = createProject({ title: 'Kept' });
    await maybeWriteDailyBackup(project, '2026-01-01');
    await maybeWriteDailyBackup({ ...project, title: 'Later' }, '2026-01-01');
    expect((await listDailyBackups(project.id))[0].project.title).toBe('Kept');
    for (let day = 2; day <= DAILY_BACKUPS_KEPT + 2; day += 1) {
      await maybeWriteDailyBackup(project, `2026-01-${String(day).padStart(2, '0')}`);
    }
    const backups = await listDailyBackups(project.id);
    expect(backups).toHaveLength(DAILY_BACKUPS_KEPT);
    expect(backups[0].day).toBe(`2026-01-${DAILY_BACKUPS_KEPT + 2}`);
  });

  it('holds a deleted project until it expires', async () => {
    const project = createProject({ title: 'Gone' });
    await moveToTrash(project);
    expect((await listTrash())[0].project.id).toBe(project.id);
    expect(await listTrash(Date.now() + (TRASH_KEPT_DAYS + 1) * 86_400_000)).toEqual([]);
    expect(await listTrash()).toEqual([]);
  });
});

describe('example projects', () => {
  it.each(['short', 'brand'] as const)('%s is structurally valid and shows the workflow', (kind) => {
    const { project } = migrateProject(buildExampleProject(kind));
    expect(validateProject(project).filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(project.storyBoard?.beats.length).toBeGreaterThanOrEqual(3);
    for (const list of [project.worldNotes, project.interviews, project.onCamera, project.deliverables]) {
      expect(list?.length).toBeGreaterThan(0);
    }
    expect(project.brief?.concept).toBeTruthy();
  });
});
