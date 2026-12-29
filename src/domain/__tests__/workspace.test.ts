import { describe, it, expect } from 'vitest';
import { CN_DEPARTMENTS, CN_PHASES, MODULE_GUIDE, MODULE_PICKER_GROUPS, PICKABLE_MODULES, cnReachableModules, offersLayoutChoice } from '../workspace';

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
  it('中国版：10 部门 × 阶段编排，全部模块融合不丢', () => {
    expect(CN_DEPARTMENTS.map((dept) => dept.id)).toEqual([
      'production', 'directing', 'cast', 'camera', 'grip',
      'lighting', 'art', 'costume', 'sound', 'post',
    ]);
    const reachable = cnReachableModules();
    // 首页今日总览 is the overview module; every other module is listed
    // under at least one department, plus the floor plan inspector.
    for (const module of PICKABLE_MODULES) {
      if (module.id === 'overview') continue;
      expect(reachable.has(module.id), module.id).toBe(true);
    }
    expect(reachable.has('inspector')).toBe(true);
    // Every schedule sub-view （排期板/通告单/时间线/单行表/出勤表/
    // 机位覆盖/工时报表/日报） is reachable from some department.
    const views = new Set(CN_DEPARTMENTS.flatMap((dept) => CN_PHASES.flatMap(
      (phase) => (dept.phases[phase] ?? []).map((entry) => entry.scheduleView).filter(Boolean),
    )));
    expect([...views].sort()).toEqual([
      'calendar', 'callsheets', 'coverage', 'dood', 'dpr', 'oneliner', 'stripboard', 'timereport',
    ]);
    for (const dept of CN_DEPARTMENTS) {
      const entries = CN_PHASES.flatMap((phase) => dept.phases[phase] ?? []);
      expect(entries.length, dept.id).toBeGreaterThan(1);
    }
  });

  it('中国版：同部门内同一模块只出现一次（跨部门共享可以）', () => {
    // Jamie 2026-12-29 截图实测：导演组剧本/分镜筹备+后期各一份、
    // 选角组演员名单筹备+实拍各一份。同部门 module+scheduleView
    // 不许重复；跨部门共享（各部门通告单/器材）不受此限。
    for (const dept of CN_DEPARTMENTS) {
      const keys = CN_PHASES.flatMap((phase) => (dept.phases[phase] ?? [])
        .map((entry) => `${entry.module}:${entry.scheduleView ?? ''}`));
      expect(new Set(keys).size, `${dept.id}: ${keys.join(',')}`).toBe(keys.length);
      // No empty phase is declared either: navigation hides empty
      // phases, but an empty declaration is dead weight.
      for (const phase of CN_PHASES) {
        if (dept.phases[phase]) expect(dept.phases[phase]!.length, `${dept.id}/${phase}`).toBeGreaterThan(0);
      }
    }
  });
});
