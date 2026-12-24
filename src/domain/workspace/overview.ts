/**
 * The overview hub's numbers. Everything here is derived from the project on
 * each read; nothing is stored (rule 37).
 */
import type { CameraElement, Project, Shot } from '../../types';
import { visibleStoryboardSlots } from '../../utils/storyboardFrames';
import type { OnCameraPerson, ProjectType, ReleaseStatus } from '../client/types';
import { dayShotProgress, type DayShotState } from '../reports/dayProgress';
import type { ProductionDay } from '../scheduling';
import { openThreads } from '../story/logic';
import type { StoryBeat } from '../story/types';
import type { Task } from '../tasks';

export const PROJECT_TYPES: ReadonlyArray<{ id: ProjectType; label: string }> = [
  { id: 'fiction', label: 'Fiction' },
  { id: 'brand', label: 'Brand & commercial' },
  { id: 'documentary', label: 'Documentary & interview' },
  { id: 'event', label: 'Event' },
  { id: 'social', label: 'Social content' },
  { id: 'music_video', label: 'Music video' },
];

/** Work made for someone: it starts from a brief and ends in a delivery. */
export const isClientType = (type: ProjectType | undefined): boolean => !!type && type !== 'fiction';

/** The sentence at the top of the overview. Client work calls it the key message. */
export const headlineOf = (project: Project): string =>
  (isClientType(project.projectType) ? project.brief?.keyMessage : undefined) ?? project.storyBoard?.logline ?? '';

/** Where a project lands when it is created or opened. */
export const landingTab = (): 'overview' => 'overview';

export type StageId = 'story' | 'script' | 'storyboard' | 'shots' | 'schedule' | 'brief' | 'concept' | 'delivery';
export type StageTab = 'bible' | 'story' | 'script' | 'storyboard' | 'shots' | 'schedule' | 'delivery';
export type StageStatus = 'done' | 'next' | 'later';

export interface OverviewStage {
  id: StageId;
  title: string;
  tab: StageTab;
  status: StageStatus;
  /** A real count, e.g. "37 of 38 frames". */
  detail: string;
  /** 0 to 1. */
  progress: number;
  /** Button text: action-worded on the next step, "Open …" elsewhere. */
  action: string;
}

interface StageDraft extends Omit<OverviewStage, 'status' | 'action'> {
  done: boolean;
  /** Cannot be, or need not be, the next step right now. */
  skip?: boolean;
  todo: string;
  open: string;
}

/** Where each shot stands. Every shot is in exactly one bucket. */
export type ShootBucket = 'shot' | 'cut' | 'skipped' | 'planned' | 'unplanned';

export interface ShootCounts extends Record<ShootBucket, number> {
  total: number;
  /** Still to shoot, with every day it was on in the past. Overlaps skipped and planned. */
  overdue: number;
}

export interface ShootProgress extends ShootCounts {
  scenes: Array<ShootCounts & { sceneNumber: string }>;
}

export interface Overview {
  stages: OverviewStage[];
  shoot: ShootProgress;
  openThreads: StoryBeat[];
  onCamera: Array<Pick<OnCameraPerson, 'id' | 'name' | 'role' | 'organisation' | 'release'>>;
  upcomingDay?: ProductionDay;
  overdueTasks: Task[];
}

export const RELEASE_LABELS: Record<ReleaseStatus, string> = {
  missing: 'Release missing',
  requested: 'Release requested',
  signed: 'Release signed',
  notice: 'Notice posted',
  not_needed: 'No release needed',
};

const plural = (count: number, word: string, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;
const ratio = (part: number, whole: number) => (whole > 0 ? Math.min(1, part / whole) : 0);
const MIN_BEATS = 3;

interface ShotContext { shot: Shot; camera?: CameraElement; sceneNumber: string }

const plannedShots = (project: Project): ShotContext[] =>
  project.setups.flatMap((setup) =>
    setup.shots.filter((shot) => shot.status !== 'omitted').map((shot) => ({
      shot,
      camera: setup.elements.find((element): element is CameraElement => element.id === shot.cameraId && element.type === 'camera'),
      sceneNumber: shot.sceneNumber || setup.sceneNumber,
    })));

const scenesOf = (project: Project) => {
  const scenes = (project.scriptScenes ?? []).filter((scene) => !scene.omitted);
  if (project.scriptScenes?.length) {
    return { count: scenes.length, numbers: scenes.map((scene) => scene.sceneNumber), eighths: scenes.reduce((sum, scene) => sum + (scene.pageLengthEighths ?? 0), 0) };
  }
  const headings = (project.scriptLines ?? []).filter((line) => line.type === 'scene');
  return { count: headings.length, numbers: [] as string[], eighths: 0 };
};

const storyStage = (project: Project, sceneCount: number): StageDraft => {
  const beats = project.storyBoard?.beats.length ?? 0;
  const missing = Math.max(0, MIN_BEATS - beats);
  return {
    id: 'story', title: 'Story', tab: 'story',
    detail: plural(beats, 'beat'),
    progress: ratio(beats, MIN_BEATS),
    done: missing === 0,
    // A production that went straight to a screenplay is not sent back to beats.
    skip: beats === 0 && sceneCount > 0,
    todo: `Write ${plural(missing, 'beat')}`,
    open: 'Open story',
  };
};

const scriptStage = (scenes: ReturnType<typeof scenesOf>): StageDraft => ({
  id: 'script', title: 'Script', tab: 'script',
  detail: scenes.eighths
    ? `${plural(scenes.count, 'scene')} · ${plural(Math.ceil(scenes.eighths / 8), 'page')}`
    : plural(scenes.count, 'scene'),
  progress: scenes.count ? 1 : 0,
  done: scenes.count > 0,
  todo: 'Write the first scene',
  open: 'Open script',
});

const storyboardStage = (shots: ShotContext[]): StageDraft => {
  const slots = shots.flatMap(({ shot, camera }) => visibleStoryboardSlots(shot, camera));
  const drawn = slots.filter((slot) => slot.frame?.image).length;
  const total = slots.length;
  return {
    id: 'storyboard', title: 'Storyboard', tab: 'storyboard',
    detail: total ? `${drawn} of ${plural(total, 'frame')}` : 'No frames yet',
    progress: ratio(drawn, total),
    done: total > 0 && drawn === total,
    skip: total === 0,
    todo: `Draw ${plural(total - drawn, 'frame')}`,
    open: 'Open storyboard',
  };
};

const shotsStage = (shots: ShotContext[], sceneNumbers: string[]): StageDraft => {
  const covered = new Set(shots.map((entry) => entry.sceneNumber));
  const bare = sceneNumbers.filter((number) => !covered.has(number)).length;
  return {
    id: 'shots', title: 'Shot list', tab: 'shots',
    detail: bare && shots.length
      ? `${plural(shots.length, 'shot')} · ${plural(bare, 'scene')} without`
      : plural(shots.length, 'shot'),
    progress: shots.length ? (sceneNumbers.length ? ratio(sceneNumbers.length - bare, sceneNumbers.length) : 1) : 0,
    done: shots.length > 0 && bare === 0,
    todo: shots.length && bare ? `Plan shots for ${plural(bare, 'scene')}` : 'Add the first shot',
    open: 'Open shot list',
  };
};

const isShootDay = (day: ProductionDay) => (day.callSheet?.type ?? 'shoot') === 'shoot';

/** A day is ready to send once it has a date, a crew call and something to do. */
const isDayReady = (day: ProductionDay) => !!day.date && !!day.crewCall && day.scheduleBlockIds.length > 0;

const scheduleStage = (project: Project, title: string): StageDraft => {
  const days = (project.productionDays ?? []).filter(isShootDay);
  const ready = days.filter(isDayReady).length;
  const unready = days.find((day) => !isDayReady(day));
  return {
    id: 'schedule', title, tab: 'schedule',
    detail: days.length ? `${ready} of ${plural(days.length, 'day')} ready` : 'No shoot days',
    progress: ratio(ready, days.length),
    done: days.length > 0 && ready === days.length,
    todo: unready ? `Finish ${unready.name}` : 'Plan a shoot day',
    open: 'Open schedule',
  };
};

const briefStage = (project: Project): StageDraft => {
  const brief = project.brief ?? {};
  const fields = [brief.client, brief.contactName || brief.contactPersonId, brief.goal, brief.audience, headlineOf(project), brief.deliveryDate];
  const filled = fields.filter((value) => value?.trim()).length;
  return {
    id: 'brief', title: 'Brief', tab: 'bible',
    detail: `${filled} of ${fields.length} fields filled`,
    progress: ratio(filled, fields.length),
    done: filled === fields.length,
    todo: `Fill in ${plural(fields.length - filled, 'brief field')}`,
    open: 'Open brief',
  };
};

const conceptStage = (project: Project): StageDraft => {
  const { concept, approval } = project.brief ?? {};
  const written = !!concept?.trim();
  return {
    id: 'concept', title: 'Concept', tab: 'bible',
    detail: approval ? `Approved by ${approval.by}` : written ? 'Awaiting approval' : 'Not written',
    progress: approval ? 1 : written ? 0.5 : 0,
    done: !!approval,
    todo: written ? 'Record approval' : 'Write the concept',
    open: 'Open concept',
  };
};

const deliveryStage = (project: Project): StageDraft => {
  const items = project.deliverables ?? [];
  const pending = items.filter((item) => item.status !== 'delivered');
  const delivered = items.length - pending.length;
  const due = pending.map((item) => item.dueDate).filter((date): date is string => !!date).sort()[0];
  return {
    id: 'delivery', title: 'Delivery', tab: 'delivery',
    detail: items.length
      ? `${delivered} of ${items.length} delivered${due ? ` · due ${due}` : ''}`
      : 'No deliverables listed',
    progress: ratio(delivered, items.length),
    done: items.length > 0 && pending.length === 0,
    todo: items.length ? `Deliver ${plural(pending.length, 'file')}` : 'List the deliverables',
    open: 'Open delivery',
  };
};

const shootProgress = (project: Project, today: string): ShootProgress => {
  // Days in shooting order, undated ones last, so the latest one decides.
  const days = [...(project.productionDays ?? [])].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const onDays = new Map<string, Array<{ state: DayShotState; past: boolean }>>();
  for (const day of days) {
    for (const entry of dayShotProgress(project, day).shots) {
      const list = onDays.get(entry.shotId) ?? [];
      list.push({ state: entry.state, past: !!day.date && day.date < today });
      onDays.set(entry.shotId, list);
    }
  }

  const empty = (): ShootCounts => ({ total: 0, shot: 0, cut: 0, skipped: 0, planned: 0, unplanned: 0, overdue: 0 });
  const all = empty();
  const scenes = new Map<string, ShootCounts>();
  for (const setup of project.setups) {
    for (const shot of setup.shots) {
      const entries = onDays.get(shot.id) ?? [];
      const bucket: ShootBucket = shot.status === 'omitted' ? 'cut'
        : shot.status === 'taken' || entries.some((entry) => entry.state === 'done') ? 'shot'
          : !entries.length ? 'unplanned'
            : entries[entries.length - 1].state === 'skipped' ? 'skipped' : 'planned';
      const overdue = (bucket === 'skipped' || bucket === 'planned') && entries.every((entry) => entry.past);
      const sceneNumber = shot.sceneNumber || setup.sceneNumber || '';
      const scene = scenes.get(sceneNumber) ?? empty();
      scenes.set(sceneNumber, scene);
      for (const counts of [all, scene]) {
        counts.total += 1;
        counts[bucket] += 1;
        if (overdue) counts.overdue += 1;
      }
    }
  }
  return {
    ...all,
    scenes: [...scenes]
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([sceneNumber, counts]) => ({ sceneNumber, ...counts })),
  };
};

export function deriveOverview(project: Project, today: string): Overview {
  const shots = plannedShots(project);
  const scenes = scenesOf(project);
  const drafts = isClientType(project.projectType)
    ? [briefStage(project), conceptStage(project), shotsStage(shots, scenes.numbers), scheduleStage(project, 'Shoot plan'), deliveryStage(project)]
    : [storyStage(project, scenes.count), scriptStage(scenes), storyboardStage(shots), shotsStage(shots, scenes.numbers), scheduleStage(project, 'Schedule')];
  const nextId = drafts.find((stage) => !stage.done && !stage.skip)?.id;
  const stages = drafts.map(({ done, todo, open, skip: _skip, ...stage }): OverviewStage => {
    const status: StageStatus = done ? 'done' : stage.id === nextId ? 'next' : 'later';
    return { ...stage, status, action: status === 'next' ? todo : open };
  });

  const doneColumns = new Set((project.taskBoards ?? []).flatMap((board) => board.columns.filter((column) => column.isDone).map((column) => column.id)));

  return {
    stages,
    shoot: shootProgress(project, today),
    openThreads: project.storyBoard ? openThreads(project.storyBoard) : [],
    onCamera: project.onCamera ?? [],
    upcomingDay: (project.productionDays ?? [])
      .filter((day) => isShootDay(day) && !!day.date && day.date >= today)
      .sort((a, b) => a.date!.localeCompare(b.date!))[0],
    overdueTasks: (project.tasks ?? [])
      .filter((task) => !task.completedAt && !doneColumns.has(task.columnId) && !!task.dueDate && task.dueDate < today)
      .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!)),
  };
}
