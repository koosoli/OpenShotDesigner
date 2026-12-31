/**
 * Small per-browser view preferences (a remembered highlighter mode, a
 * storyboard thumbnail size). Not project data: they never travel with a
 * file. Storage can be missing or throw (private windows, blocked site
 * data), so every access is guarded and falls back to the default.
 */

import { SHOT_LIST_BOARD_SIZES, type ShotListBoardSize } from '../domain/printing/shotListPresentation';
export { SHOT_LIST_BOARD_SIZES, type ShotListBoardSize };

const PREFIX = 'openshotdesigner_ui_';

export const readUiPref = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
  try {
    const value = localStorage.getItem(PREFIX + key);
    return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
};

export const writeUiPref = (key: string, value: string): void => {
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch {
    // Preference only; nothing to recover.
  }
};

/** The shot list's storyboard view, shared with its print and PDF exports. */
export const readShotListBoardSize = (): ShotListBoardSize =>
  readUiPref<ShotListBoardSize>('shotlist_board_size', SHOT_LIST_BOARD_SIZES, 'M');
/** 'on' / 'off' once the person has chosen; 'auto' = follow whether boards exist. */
export const readShotListBoardsShown = (): 'on' | 'off' | 'auto' =>
  readUiPref<'on' | 'off' | 'auto'>('shotlist_board_show', ['on', 'off', 'auto'], 'auto');

/** Schedule module views, remembered per browser; other modules can ask for one. */
export type ScheduleView = 'stripboard' | 'oneliner' | 'dood' | 'calendar' | 'callsheets' | 'coverage' | 'timereport' | 'dpr';
export const SCHEDULE_VIEWS: readonly ScheduleView[] = ['stripboard', 'oneliner', 'dood', 'calendar', 'callsheets', 'coverage', 'timereport', 'dpr'];
/**
 * A view another module asked for, held in memory as well as stored: the
 * stored preference is only a convenience and is lost when storage is full or
 * blocked, which left a "Day out of days" link opening the Schedule on its
 * board. The in-memory request always arrives.
 */
let requestedScheduleView: ScheduleView | null = null;
/** Fired when a view is requested, so a Schedule that is already open follows. */
export const SCHEDULE_VIEW_EVENT = 'openshotdesigner:schedule-view';

export const readScheduleView = (): ScheduleView =>
  requestedScheduleView ?? readUiPref<ScheduleView>('schedule_view', SCHEDULE_VIEWS, 'stripboard');
/** Open the Schedule module on `view` (e.g. a "Day out of days" link). */
export const requestScheduleView = (view: ScheduleView): void => {
  requestedScheduleView = view;
  writeUiPref('schedule_view', view);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<ScheduleView>(SCHEDULE_VIEW_EVENT, { detail: view }));
};

/** The left navigator: full rail or icons, and the groups the person folded. */
export const readNavigatorCollapsed = (): boolean =>
  readUiPref<'open' | 'icons'>('navigator', ['open', 'icons'], 'open') === 'icons';
export const writeNavigatorCollapsed = (collapsed: boolean): void =>
  writeUiPref('navigator', collapsed ? 'icons' : 'open');
export const readFoldedNavigatorGroups = (): string[] => {
  try {
    return (localStorage.getItem(PREFIX + 'navigator_folded') ?? '').split('|').filter(Boolean);
  } catch {
    return [];
  }
};
export const writeFoldedNavigatorGroups = (labels: readonly string[]): void =>
  writeUiPref('navigator_folded', labels.join('|'));

/** Workspaces the person chose to keep beside the floor plan instead of as a full page. */
export const readBesidePlanWorkspaces = (): string[] => {
  try {
    return (localStorage.getItem(PREFIX + 'beside_plan') ?? '').split('|').filter(Boolean);
  } catch {
    return [];
  }
};
export const writeBesidePlanWorkspaces = (ids: readonly string[]): void =>
  writeUiPref('beside_plan', ids.join('|'));

/** The live shot tracker is an overlay the top bar owns; the navigator asks for it. */
export const ON_SET_MODE_EVENT = 'openshotdesigner:on-set-mode';
export const requestOnSetMode = (): void => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(ON_SET_MODE_EVENT));
};

/** How workspaces open: each as a full page, or as tabs in the panel beside the floor plan. */
export type WorkspaceLayout = 'pages' | 'tabs';
export const WORKSPACE_LAYOUT_EVENT = 'openshotdesigner:workspace-layout';
// Held in memory too, so the choice works where storage is blocked.
let chosenWorkspaceLayout: WorkspaceLayout | null = null;
export const readWorkspaceLayout = (): WorkspaceLayout =>
  chosenWorkspaceLayout ?? readUiPref<WorkspaceLayout>('workspace_layout', ['pages', 'tabs'], 'pages');
export const writeWorkspaceLayout = (layout: WorkspaceLayout): void => {
  chosenWorkspaceLayout = layout;
  writeUiPref('workspace_layout', layout);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(WORKSPACE_LAYOUT_EVENT));
};

/** 中国版 department order in the left rail, dragged by hand; per browser. */
export const CN_DEPT_ORDER_EVENT = 'openshotdesigner:cn-dept-order';
export const readCnDepartmentOrder = (): string[] => {
  try {
    return (localStorage.getItem(PREFIX + 'cn_dept_order') ?? '').split('|').filter(Boolean);
  } catch {
    return [];
  }
};
export const writeCnDepartmentOrder = (ids: readonly string[]): void => {
  writeUiPref('cn_dept_order', ids.join('|'));
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CN_DEPT_ORDER_EVENT));
};
