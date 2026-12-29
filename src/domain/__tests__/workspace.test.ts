import { describe, it, expect } from 'vitest';
import { MODULE_GUIDE, MODULE_PICKER_GROUPS, PICKABLE_MODULES, offersLayoutChoice } from '../workspace';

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

  it('offers the full-page/tabs layout choice only on shoot-prep workspaces', () => {
    // Jamie 2026-12-29: 整页/页签只在拍摄准备栏下显示，其他模块都整页。
    for (const id of ['inspector', 'storyboard', 'shots']) {
      expect(offersLayoutChoice(id), id).toBe(true);
    }
    for (const module of PICKABLE_MODULES) {
      if (module.id === 'storyboard' || module.id === 'shots') continue;
      expect(offersLayoutChoice(module.id), module.id).toBe(false);
    }
  });
});
