import { describe, it, expect } from 'vitest';
import { MODULE_GUIDE, MODULE_PICKER_GROUPS, PICKABLE_MODULES } from '../workspace';

describe('workspaces', () => {
  it('lists every workspace exactly once', () => {
    const ids = PICKABLE_MODULES.map((module) => module.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining([
      'shots', 'storyboard', 'script', 'moodboard', 'documents', 'locations', 'contacts', 'budget', 'tasks',
      'story', 'overview', 'bible', 'interviews', 'delivery', 'equipment', 'connections', 'power', 'rigging', 'logistics', 'schedule', 'run_of_show', 'continuity',
    ]));
    expect(ids).toHaveLength(22);
  });

  it('has no group with a single workspace', () => {
    for (const group of MODULE_PICKER_GROUPS) expect(group.modules.length).toBeGreaterThan(1);
  });

  it('explains every workspace', () => {
    for (const module of PICKABLE_MODULES) expect(MODULE_GUIDE[module.id]?.purpose).toBeTruthy();
  });
});
