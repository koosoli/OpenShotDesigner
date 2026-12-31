import { describe, it, expect } from 'vitest';
import { CN_DEPARTMENTS, CN_PHASES, MODULE_GUIDE, MODULE_PICKER_GROUPS, PICKABLE_MODULES, cnAllEntries, cnDepartmentEntries, cnEntryKey, cnReachableModules, cnSharedEntries, isCnEntryCurrent, offersLayoutChoice, orderCnDepartments } from '../workspace';
import { EDITIONS } from '../../i18n/dictionary';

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
  it('中国版：15 部门 × 阶段编排，全部模块融合不丢', () => {
    // Jamie 2026-12-30: 服装/造型/化妆拆三组，主创人员单独一部门，
    // 增加「其他」（客户/投资人）。
    expect(CN_DEPARTMENTS.map((dept) => dept.id)).toEqual([
      'production', 'finance', 'directing', 'keycrew', 'cast', 'camera', 'grip',
      'lighting', 'art', 'wardrobe', 'styling', 'makeup', 'sound', 'post', 'other',
    ]);
    const reachable = cnReachableModules();
    // 首页今日总览 is the overview module; every other module is listed
    // under at least one department, plus the floor plan inspector.
    for (const module of PICKABLE_MODULES) {
      // 任务/技术连接入口已从中国版删掉 (Jamie, 2026-12-30)，原版保留。
      if (['overview', 'tasks', 'connections'].includes(module.id)) continue;
      expect(reachable.has(module.id), module.id).toBe(true);
    }
    expect(reachable.has('tasks')).toBe(false);
    expect(reachable.has('connections')).toBe(false);
    expect(reachable.has('inspector')).toBe(true);
    // Every schedule sub-view except 机位覆盖 (deleted from the China
    // layout, Jamie 2026-12-30) is reachable from some department.
    const views = new Set(CN_DEPARTMENTS.flatMap((dept) => CN_PHASES.flatMap(
      (phase) => (dept.phases[phase] ?? []).map((entry) => entry.scheduleView).filter(Boolean),
    )));
    expect([...views].sort()).toEqual([
      'calendar', 'callsheets', 'dood', 'dpr', 'oneliner', 'stripboard', 'timereport',
    ]);
    for (const dept of CN_DEPARTMENTS) {
      const entries = CN_PHASES.flatMap((phase) => dept.phases[phase] ?? []);
      expect(entries.length, dept.id).toBeGreaterThan(1);
    }
  });

  it('中国版：同部门内同一模块只出现一次（跨部门共享可以）', () => {
    // Jamie 2026-12-29 截图实测：导演组剧本/分镜筹备+后期各一份、
    // 选角组演员名单筹备+实拍各一份。同部门 module+scheduleView
    // 不许重复；跨部门共享（各部门器材/演职）不受此限。
    for (const dept of CN_DEPARTMENTS) {
      const keys = CN_PHASES.flatMap((phase) => (dept.phases[phase] ?? [])
        .map((entry) => `${entry.module}:${entry.scheduleView ?? ''}:${entry.labelKey ?? ''}`));
      expect(new Set(keys).size, `${dept.id}: ${keys.join(',')}`).toBe(keys.length);
      // No empty phase is declared either: navigation hides empty
      // phases, but an empty declaration is dead weight.
      for (const phase of CN_PHASES) {
        if (dept.phases[phase]) expect(dept.phases[phase]!.length, `${dept.id}/${phase}`).toBeGreaterThan(0);
      }
    }
  });
  it('中国版：共享模块跨部门出现，但高亮只亮点击的那个入口', () => {
    // Jamie 2026-12-29 截图：美术组「美术视觉参考」与造型服化组
    // 「视觉参考」点一个、两个同时亮。共享入口数据同源、入口各自
    // 独立：激活键 = 部门+阶段+模块+子视图，任一入口被点时全导航
    // 恰好一个入口判为 current。
    const shared = cnSharedEntries();
    // 已知共享项都在审计清单里（视觉参考/连续性/剧本/技术连接/
    // 演职/器材/分镜/场景/交付/跟组/文件…）。
    for (const id of ['moodboard:', 'continuity:', 'script:',
      'contacts:', 'equipment:', 'storyboard:',
      'locations:', 'inspector:', 'delivery:',
      'shots:', 'documents:', 'budget:',
      'schedule:callsheets']) {
      expect(shared.has(id), id).toBe(true);
    }
    // 每部门都有剧本/通告/预算支出（Jamie 2026-12-30，OA 流程）；
    // 排期子视图（排期板/单行表/出勤表/日报/工时）仍只在制片组，
    // 机位覆盖入口已删。
    for (const dept of CN_DEPARTMENTS) {
      const entries = CN_PHASES.flatMap((phase) => dept.phases[phase] ?? []);
      expect(entries.some((entry) => entry.module === 'script'), dept.id).toBe(true);
      expect(entries.some((entry) => entry.scheduleView === 'callsheets'), dept.id).toBe(true);
      // 主创人员不需要预算支出 (Jamie, 2026-12-31).
      expect(entries.some((entry) => entry.module === 'budget'), dept.id).toBe(dept.id !== 'keycrew');
      expect(entries.some((entry) => entry.scheduleView === 'coverage'), dept.id).toBe(false);
      expect(entries.some((entry) => entry.module === 'tasks'), dept.id).toBe(false);
      expect(entries.some((entry) => entry.module === 'connections'), dept.id).toBe(false);
    }
    for (const id of ['schedule:dpr', 'schedule:dood', 'schedule:stripboard', 'run_of_show:']) {
      expect(shared.has(id), id).toBe(false);
    }
    // 后勤只在制片组（Jamie, 2026-12-30：美术组后勤归制片）。
    const logisticsDepts = cnAllEntries()
      .filter((item) => item.entry.module === 'logistics')
      .map((item) => item.department);
    expect(logisticsDepts).toEqual(['production']);
    // 每部门都有组员入口（主创/演员/客户投资人各有名单入口）。
    for (const dept of CN_DEPARTMENTS) {
      const entries = CN_PHASES.flatMap((phase) => dept.phases[phase] ?? []);
      expect(entries.some((entry) => entry.module === 'contacts'), dept.id).toBe(true);
    }
    const all = cnAllEntries();
    // 入口键全导航唯一。
    expect(new Set(all.map((item) => item.key)).size).toBe(all.length);
    for (const clicked of all) {
      const lit = all.filter((item) => isCnEntryCurrent(
        clicked.key, item.department, item.phase, item.entry,
        clicked.entry.module, clicked.entry.scheduleView));
      expect(lit.map((item) => item.key), clicked.key).toEqual([clicked.key]);
    }
    // 没点过部门入口（从别处打开模块）时，共享入口一个都不亮。
    for (const item of all) {
      expect(isCnEntryCurrent(null, item.department, item.phase, item.entry,
        item.entry.module, item.entry.scheduleView)).toBe(false);
    }
    // 点了通告单入口后在模块内切到日报子视图，通告单入口不再亮。
    const callSheet = all.find((item) => item.key === 'production:shoot:schedule:callsheets:')!;
    expect(isCnEntryCurrent(callSheet.key, callSheet.department, callSheet.phase,
      callSheet.entry, 'schedule', 'dpr')).toBe(false);
    expect(cnEntryKey('art', 'prep', { module: 'moodboard' })).toBe('art:prep:moodboard::');
  });

  it('中国版：部门可拖动排序，旧顺序不丢新部门（Jamie, 2026-12-30）', () => {
    const ordered = orderCnDepartments(['camera', 'production', '不存在的部门', 'camera']);
    expect(ordered.slice(0, 2).map((dept) => dept.id)).toEqual(['camera', 'production']);
    // Every department still listed exactly once, missing ones keep
    // their default relative order at the end.
    expect(ordered.map((dept) => dept.id).sort())
      .toEqual(CN_DEPARTMENTS.map((dept) => dept.id).sort());
    expect(orderCnDepartments([]).map((dept) => dept.id))
      .toEqual(CN_DEPARTMENTS.map((dept) => dept.id));
  });

  it('中国版：部门页签一字排开，阶段作标签、入口不重不漏', () => {
    // 左侧只列部门；部门内入口在主区域顶部成页签。展开顺序 = 阶段
    // 顺序，集合与部门声明完全一致，键唯一（高亮只亮一个的前提）。
    for (const dept of CN_DEPARTMENTS) {
      const flat = cnDepartmentEntries(dept);
      const declared = CN_PHASES.flatMap((phase) => dept.phases[phase] ?? []);
      expect(flat.map((item) => item.entry), dept.id).toEqual(declared);
      expect(new Set(flat.map((item) => item.key)).size).toBe(flat.length);
      const phaseOrder = flat.map((item) => CN_PHASES.indexOf(item.phase));
      expect(phaseOrder).toEqual([...phaseOrder].sort((a, b) => a - b));
    }
    // 机位覆盖入口已删（Jamie 2026-12-30）；选角组有组员+演员名单两入口。
    const production = CN_DEPARTMENTS.find((dept) => dept.id === 'production')!;
    expect(cnDepartmentEntries(production)
      .some((item) => item.entry.scheduleView === 'coverage')).toBe(false);
    const cast = CN_DEPARTMENTS.find((dept) => dept.id === 'cast')!;
    const castLabels = cnDepartmentEntries(cast).map((item) => item.entry.labelKey);
    expect(castLabels).toContain('cn.entry.deptCrew');
    expect(castLabels).toContain('cn.entry.castList');
  });

  it('版本切换是数据驱动清单（下拉菜单，加新国版本只加一项）', () => {
    expect(EDITIONS.map((option) => option.id)).toEqual(['cn', 'intl']);
    for (const option of EDITIONS) {
      expect(option.labelKey).toBe(`edition.${option.id}`);
      expect(option.hintKey).toBe(`edition.${option.id}Hint`);
    }
  });
});
