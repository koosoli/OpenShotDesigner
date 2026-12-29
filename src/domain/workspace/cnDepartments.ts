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
 * list; every department checks the 通告单）, exactly like the paper
 * workflow. Within one department, however, a module (module +
 * scheduleView) appears exactly once, in its most natural phase
 * (Jamie, 2026-12-29: 导演组剧本/分镜不要筹备、后期各一份）— the same
 * entry repeated across phases of the same department reads as a bug,
 * not as sharing. A unit test locks this in. Permission filtering
 * still applies per module id, so a hidden module is hidden from
 * every department that lists it.
 *
 * Department ids match the permission departments in
 * `domain/permissions.ts` (cast = 选角组， grip = 移动组，
 * costume = 造型服化组）, so navigation and permissions stay aligned.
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
      prep: [m('budget'), m('locations'), s('stripboard', 'cn.entry.coordination'), s('oneliner'), s('calendar'), m('tasks')],
      shoot: [s('callsheets'), s('dpr'), s('timereport'), m('logistics'), m('run_of_show')],
      delivery: [m('delivery'), m('documents'), m('interviews')],
    },
  },
  {
    id: 'directing', // 导演组：剧本/分镜/场记
    phases: {
      prep: [m('bible'), m('story'), m('script'), m('storyboard'), m('moodboard')],
      shoot: [s('callsheets'), m('continuity', 'cn.entry.scriptContinuity'), s('dpr'), m('run_of_show')],
      delivery: [m('delivery')],
    },
  },
  {
    id: 'cast', // 选角组：主演/跟组/群演、到场档期
    phases: {
      prep: [m('contacts', 'cn.entry.castList')],
      shoot: [s('dood'), s('callsheets')],
    },
  },
  {
    id: 'camera', // 摄影组：平面图/机位/镜头表
    phases: {
      prep: [m('inspector'), m('shots'), m('storyboard')],
      shoot: [m('equipment', 'cn.entry.cameraGear'), m('connections'), s('coverage'), s('callsheets')],
      delivery: [m('delivery', 'cn.entry.archive')],
    },
  },
  {
    id: 'grip', // 移动组：轨道摇臂/吊装
    phases: {
      shoot: [m('equipment', 'cn.entry.gripGear'), m('rigging'), s('callsheets')],
    },
  },
  {
    id: 'lighting', // 灯光组：灯光设计/供电
    phases: {
      prep: [m('equipment', 'cn.entry.lightingGear')],
      shoot: [m('power'), m('connections'), s('callsheets')],
    },
  },
  {
    id: 'art', // 美术组：美术设计/制景道具
    phases: {
      prep: [m('moodboard', 'cn.entry.artMoodboard'), m('locations', 'cn.entry.artLocations'), m('inspector')],
      shoot: [m('logistics'), s('callsheets')],
    },
  },
  {
    id: 'costume', // 造型服化组：服装/化妆/造型连续性
    phases: {
      prep: [m('moodboard'), m('contacts')],
      shoot: [m('continuity', 'cn.entry.costumeContinuity'), s('callsheets'), s('dood')],
    },
  },
  {
    id: 'sound', // 录音组：现场录音/后期声音
    phases: {
      shoot: [m('equipment', 'cn.entry.soundGear'), m('connections'), s('callsheets')],
      post: [m('continuity'), m('script')],
      delivery: [m('delivery')],
    },
  },
  {
    id: 'post', // 剪辑后期组：跟组剪辑/调色特效/母版
    phases: {
      shoot: [m('shots', 'cn.entry.followEdit'), m('storyboard')],
      post: [m('interviews'), m('script')],
      delivery: [m('delivery', 'cn.entry.archive')],
    },
  },
];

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
