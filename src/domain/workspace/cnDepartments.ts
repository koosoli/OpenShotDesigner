import type { ModuleId } from './types';

/**
 * 中国版 workspace layout (Jamie, 2026-12-29): department first, phase
 * second — the way a mainland crew is organised for the whole production
 * cycle （立项筹备 → 实拍 → 后期 → 交付归档）.
 *
 * This is navigation only. Every entry opens an existing module (or one
 * view of the schedule module: 通告单/日报/出勤表/…); no module is
 * created, renamed in storage, or dropped. A shared module may be listed
 * under several departments (each department's 器材 is the same gear
 * list; each department's 组员 opens the same crew list scoped to
 * that department), exactly like the paper workflow. Every department
 * also lists 剧本 / 通告 / 预算支出 (Jamie, 2026-12-30, OA 流程）:
 * the script and call sheet are published down to chosen departments
 * as numbered versions (domain/cnWorkflow), and each department's
 * budget requests go to 制片组 for approval. 任务 / 机位覆盖 /
 * 技术连接 entries were removed from the China layout the same day
 * (the modules themselves stay in the original edition). 后勤 lives
 * only under 制片组 (moved out of 美术组 the same day). Within one department, a module (module +
 * scheduleView) appears exactly once, in its most natural phase
 * (Jamie, 2026-12-29: 导演组剧本/分镜不要筹备、后期各一份）— the same
 * entry repeated across phases of the same department reads as a bug,
 * not as sharing. A unit test locks this in. Permission filtering
 * still applies per module id, so a hidden module is hidden from
 * every department that lists it.
 *
 * Department ids match the permission departments in
 * `domain/permissions.ts` (cast = 选角组， grip = 移动组， wardrobe/
 * styling/makeup = 服装/造型/化妆组， keycrew = 主创人员， other =
 * 其他/客户投资人）, so navigation and permissions stay aligned.
 */
export type CnPhaseId = 'prep' | 'shoot' | 'post' | 'delivery';
export const CN_PHASES: readonly CnPhaseId[] = ['prep', 'shoot', 'post', 'delivery'];

export interface CnEntry {
  /** Module opened; 'inspector' is the scene floor plan. */
  module: ModuleId | 'inspector';
  /** Schedule sub-view to open on (module must be 'schedule'). */
  scheduleView?: 'stripboard' | 'callsheets' | 'calendar' | 'oneliner' | 'dood' | 'coverage' | 'timereport' | 'dpr';
  /** Dictionary key overriding the module/view name for this department. */
  labelKey?: string;
}

export interface CnDepartment {
  id: string;
  phases: Partial<Record<CnPhaseId, CnEntry[]>>;
}

const m = (module: CnEntry['module'], labelKey?: string): CnEntry => ({ module, labelKey });
const s = (scheduleView: NonNullable<CnEntry['scheduleView']>, labelKey?: string): CnEntry =>
  ({ module: 'schedule', scheduleView, labelKey });

export const CN_DEPARTMENTS: readonly CnDepartment[] = [
  {
    id: 'production', // 制片组：统筹/通告单/日报/预算/文件
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('script'), m('budget', 'cn.entry.deptBudget'), m('locations', 'cn.entry.scene'), s('stripboard', 'cn.entry.coordination'), s('oneliner'), s('calendar')],
      shoot: [s('callsheets'), s('dood'), s('dpr'), s('timereport'), m('logistics'), m('run_of_show')],
      delivery: [m('delivery'), m('documents'), m('interviews')],
    },
  },
  {
    id: 'finance', // 财务组：预算/报销三级审批最后一环（Jamie, 2026-12-31）
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('script'), m('budget', 'cn.entry.deptBudget'), m('documents')],
      shoot: [s('callsheets')],
    },
  },
  {
    id: 'directing', // 导演组：剧本/分镜/场记；剧本定稿后发布下发各部门（OA）
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('bible'), m('story'), m('documents'), m('script'), m('storyboard'), m('moodboard'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets'), m('continuity', 'cn.entry.scriptContinuity')],
      delivery: [m('delivery')],
    },
  },
  {
    id: 'keycrew', // 主创人员：单独一部门，只含主创（导演/摄影指导/制片人等具名岗位）
    phases: {
      prep: [m('contacts', 'cn.entry.keyCrewList'), m('script')], // 主创不需要预算支出 (Jamie, 2026-12-31)
      shoot: [s('callsheets')],
    },
  },
  {
    id: 'cast', // 选角组：组员（选角工作人员）+ 演员名单（主演/跟组/群演）
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('contacts', 'cn.entry.castList'), m('documents'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets')],
    },
  },
  {
    id: 'camera', // 摄影组：平面图/机位/镜头表
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('inspector'), m('shots'), m('storyboard'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets'), m('equipment', 'cn.entry.cameraGear')],
      delivery: [m('delivery', 'cn.entry.archive')],
    },
  },
  {
    id: 'grip', // 移动组：轨道摇臂/吊装
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets'), m('equipment', 'cn.entry.gripGear'), m('rigging')],
    },
  },
  {
    id: 'lighting', // 灯光组：灯光设计/供电
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('equipment', 'cn.entry.lightingGear'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets'), m('power')],
    },
  },
  {
    id: 'art', // 美术组：美术设计/制景道具
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('moodboard', 'cn.entry.artMoodboard'), m('locations', 'cn.entry.artLocations'), m('inspector'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets')],
    },
  },
  {
    id: 'wardrobe', // 服装组：服装设计/服装连续性
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('moodboard', 'cn.entry.wardrobeMoodboard'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets'), m('continuity', 'cn.entry.wardrobeContinuity')],
    },
  },
  {
    id: 'styling', // 造型组：整体造型/造型连续性
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('moodboard', 'cn.entry.stylingMoodboard'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets'), m('continuity', 'cn.entry.stylingContinuity')],
    },
  },
  {
    id: 'makeup', // 化妆组：化妆发型/化妆连续性
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('moodboard', 'cn.entry.makeupMoodboard'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets'), m('continuity', 'cn.entry.makeupContinuity')],
    },
  },
  {
    id: 'sound', // 录音组：现场录音/后期声音
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets'), m('equipment', 'cn.entry.soundGear')],
      post: [m('continuity')],
      delivery: [m('delivery')],
    },
  },
  {
    id: 'post', // 剪辑后期组：跟组剪辑/调色特效/母版
    phases: {
      prep: [m('contacts', 'cn.entry.deptCrew'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets'), m('shots', 'cn.entry.followEdit'), m('storyboard')],
      post: [m('interviews')],
      delivery: [m('delivery', 'cn.entry.archive')],
    },
  },
  {
    id: 'other', // 其他：客户/投资人等剧组外联系人
    phases: {
      prep: [m('contacts', 'cn.entry.clientList'), m('documents'), m('script'), m('budget', 'cn.entry.deptBudget')],
      shoot: [s('callsheets')],
    },
  },
];

/**
 * Identity of one navigation entry: department + phase + module +
 * schedule view. A shared module listed under several departments is
 * several entries opening the same data — each entry is its own, and
 * only the entry actually clicked highlights (Jamie, 2026-12-29:
 * 美术组「美术视觉参考」 and 服装组「服装视觉参考」 must not light up
 * together). Highlighting by module id alone lit every department's
 * copy at once, so the active key is this full entry key.
 */
export const cnEntryKey = (departmentId: string, phase: CnPhaseId, entry: CnEntry): string =>
  `${departmentId}:${phase}:${entry.module}:${entry.scheduleView ?? ''}:${entry.labelKey ?? ''}`;

/** Every entry in the layout, with its key (for audits and tests). */
export const cnAllEntries = (): Array<{ department: string; phase: CnPhaseId; entry: CnEntry; key: string }> =>
  CN_DEPARTMENTS.flatMap((dept) => CN_PHASES.flatMap((phase) =>
    (dept.phases[phase] ?? []).map((entry) => ({
      department: dept.id, phase, entry, key: cnEntryKey(dept.id, phase, entry),
    }))));

/**
 * Entries shared across departments (same module + schedule view under
 * more than one department): 器材， 视觉参考， 连续性， 剧本，
 * 技术连接， 演职… Data is one copy; navigation entries are many.
 * 通告单/排期 is deliberately NOT shared (see header).
 */
export const cnSharedEntries = (): Map<string, ReturnType<typeof cnAllEntries>> => {
  const byModule = new Map<string, ReturnType<typeof cnAllEntries>>();
  for (const item of cnAllEntries()) {
    const id = `${item.entry.module}:${item.entry.scheduleView ?? ''}`;
    byModule.set(id, [...(byModule.get(id) ?? []), item]);
  }
  return new Map([...byModule].filter(([, items]) =>
    new Set(items.map((item) => item.department)).size > 1));
};

/**
 * Is this entry the highlighted one? Only when it is the exact entry
 * that was clicked (`activeKey`), its module is the open panel, and —
 * for schedule entries — its sub-view is the one showing. Any other
 * department's copy of the same module stays unlit.
 */
export const isCnEntryCurrent = (
  activeKey: string | null,
  departmentId: string,
  phase: CnPhaseId,
  entry: CnEntry,
  activeModule: string,
  scheduleView?: string,
): boolean => activeKey === cnEntryKey(departmentId, phase, entry)
  && entry.module === activeModule
  && (!entry.scheduleView || entry.scheduleView === scheduleView);

/** Every module the China layout can reach (for coverage tests). */
export const cnReachableModules = (): Set<string> => new Set(
  CN_DEPARTMENTS.flatMap((dept) => CN_PHASES.flatMap((phase) =>
    (dept.phases[phase] ?? []).map((entry) => entry.module))),
);

/** First department/phase listing a module, for breadcrumbs. */
export const cnHomeOf = (moduleId: string): { department: string; phase: CnPhaseId } | undefined => {
  for (const dept of CN_DEPARTMENTS) {
    for (const phase of CN_PHASES) {
      if ((dept.phases[phase] ?? []).some((entry) => entry.module === moduleId)) {
        return { department: dept.id, phase };
      }
    }
  }
  return undefined;
};

/**
 * Departments in the person's own order (Jamie, 2026-12-30: 左侧部门列表
 * 可拖动上下排序）. `order` is the stored id list; unknown ids are
 * dropped and departments missing from it keep their default place at
 * the end, so a new department never vanishes from an old order.
 */
export const orderCnDepartments = (order: readonly string[]): CnDepartment[] => {
  const byId = new Map(CN_DEPARTMENTS.map((dept) => [dept.id, dept]));
  const seen = new Set<string>();
  const ordered: CnDepartment[] = [];
  for (const id of order) {
    const dept = byId.get(id);
    if (dept && !seen.has(id)) { seen.add(id); ordered.push(dept); }
  }
  for (const dept of CN_DEPARTMENTS) if (!seen.has(dept.id)) ordered.push(dept);
  return ordered;
};

/**
 * One department's entries flattened in phase order, for the tab strip
 * across the top of the main area (Jamie, 2026-12-30: 左侧只显示部门，
 * 点部门后部门内信息在主区域顶部一字排开成页签）. The phase rides
 * along as a small tag on each tab instead of a second level of
 * expansion in the rail.
 */
export const cnDepartmentEntries = (dept: CnDepartment): Array<{ phase: CnPhaseId; entry: CnEntry; key: string }> =>
  CN_PHASES.flatMap((phase) => (dept.phases[phase] ?? []).map((entry) => ({
    phase, entry, key: cnEntryKey(dept.id, phase, entry),
  })));
