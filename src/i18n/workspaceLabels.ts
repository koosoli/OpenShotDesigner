import type { I18nKey, I18nParams } from './dictionary';

type Translate = (key: I18nKey, params?: I18nParams) => string;

/**
 * Display names for workspace modules, groups and schedule views.
 *
 * The domain layer keeps its English labels (they are also used as stable
 * identifiers in places like the navigator's folded-group storage), so the
 * interface maps ids to dictionary keys here instead of translating the
 * domain strings themselves. Unknown ids fall back to the caller's label.
 */
const MODULE_KEYS: Record<string, I18nKey> = {
  overview: 'workspace.overview',
  bible: 'workspace.bible',
  story: 'workspace.story',
  script: 'workspace.script',
  moodboard: 'workspace.moodboard',
  storyboard: 'workspace.storyboard',
  shots: 'workspace.shots',
  documents: 'workspace.documents',
  locations: 'workspace.locations',
  contacts: 'workspace.contacts',
  budget: 'workspace.budget',
  tasks: 'workspace.tasks',
  equipment: 'workspace.equipment',
  connections: 'workspace.connections',
  power: 'workspace.power',
  rigging: 'workspace.rigging',
  logistics: 'workspace.logistics',
  schedule: 'workspace.schedule',
  run_of_show: 'workspace.run_of_show',
  continuity: 'workspace.continuity',
  interviews: 'workspace.interviews',
  delivery: 'workspace.delivery',
  inspector: 'workspace.inspector',
  floorplan: 'workspace.floorPlan',
};

const SHORT_KEYS: Record<string, I18nKey> = {
  documents: 'workspace.short.documents',
  equipment: 'workspace.short.equipment',
  schedule: 'workspace.short.schedule',
  tasks: 'workspace.short.tasks',
  locations: 'workspace.short.locations',
  contacts: 'workspace.short.contacts',
};

const GROUP_KEYS: Record<string, I18nKey> = {
  Develop: 'group.develop',
  'Shoot prep': 'group.shootPrep',
  'Production office': 'group.productionOffice',
  Technical: 'group.technical',
  Schedule: 'group.schedule',
  'Client work': 'group.clientWork',
};

const SCHEDULE_VIEW_KEYS: Record<string, I18nKey> = {
  stripboard: 'scheduleDest.stripboard',
  callsheets: 'scheduleDest.callsheets',
  calendar: 'scheduleDest.calendar',
  oneliner: 'scheduleDest.oneliner',
  dood: 'scheduleDest.dood',
  coverage: 'scheduleDest.coverage',
  timereport: 'scheduleDest.timereport',
  dpr: 'scheduleDest.dpr',
};

/** Full module name for display, e.g. in menus and the production overview. */
export const moduleLabel = (t: Translate, id: string, fallback: string): string => {
  const key = MODULE_KEYS[id];
  return key ? t(key) : fallback;
};

/** Short tab/rail name where one exists, otherwise the full module name. */
export const moduleShortLabel = (t: Translate, id: string, fallback: string): string => {
  const key = SHORT_KEYS[id];
  return key ? t(key) : moduleLabel(t, id, fallback);
};

/** Navigator group heading; the English label remains the storage key. */
export const groupLabel = (t: Translate, label: string): string => {
  const key = GROUP_KEYS[label];
  return key ? t(key) : label;
};

/** Schedule sub-view name (stripboard, call sheets, …). */
export const scheduleViewLabel = (t: Translate, view: string, fallback: string): string => {
  const key = SCHEDULE_VIEW_KEYS[view];
  return key ? t(key) : fallback;
};

/** 中国版 department heading, e.g. 制片组 / Production （制片组）. */
export const cnDepartmentLabel = (t: Translate, departmentId: string): string =>
  t(`cn.dept.${departmentId}` as I18nKey);

/** 中国版 phase heading: 筹备 / 实拍 / 后期 / 交付归档. */
export const cnPhaseLabel = (t: Translate, phase: string): string =>
  t(`cn.phase.${phase}` as I18nKey);
