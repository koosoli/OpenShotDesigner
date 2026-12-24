import { describe, expect, it } from 'vitest';
import type { Project, Shot } from '../../types';
import { createProject } from '../../utils/projectLibrary';
import { deriveOverview, headlineOf, landingTab } from './overview';

const TODAY = '2026-12-24';
const blank = (patch: Partial<Project> = {}): Project => ({ ...createProject({ title: 'Test' }), ...patch });
const stage = (project: Project, id: string) => deriveOverview(project, TODAY).stages.find((item) => item.id === id)!;
const nextSteps = (project: Project) => deriveOverview(project, TODAY).stages.filter((item) => item.status === 'next');
const beats = (count: number) => ({
  acts: [], links: [],
  beats: Array.from({ length: count }, (_, i) => ({ id: `b${i}`, title: `Beat ${i}`, x: 0, y: 0 })),
});

describe('overview stages', () => {
  it('has exactly one next step on a new project, worded as an action', () => {
    expect(nextSteps(blank())).toMatchObject([{ id: 'story', action: 'Write 3 beats' }]);
    expect(stage(blank(), 'script').action).toBe('Open script');
  });

  it('counts down the missing beats and marks story done at three', () => {
    expect(stage(blank({ storyBoard: beats(2) }), 'story').action).toBe('Write 1 beat');
    expect(stage(blank({ storyBoard: beats(3) }), 'story').status).toBe('done');
  });

  it('does not send a scripted production back to beats', () => {
    const project = blank({ scriptScenes: [{ id: 's', sceneNumber: '1', heading: 'INT. A', pageLengthEighths: 9, characterIds: [], breakdownItemIds: [] }] });
    expect(stage(project, 'story').status).toBe('later');
    expect(stage(project, 'script')).toMatchObject({ status: 'done', detail: '1 scene · 2 pages' });
    expect(nextSteps(project)).toMatchObject([{ id: 'storyboard', action: 'Draw 1 frame' }]);
  });

  it('counts boarded frames and leaves omitted shots out', () => {
    const project = blank({ storyBoard: beats(3), scriptScenes: [{ id: 's', sceneNumber: '1', heading: 'INT. A', characterIds: [], breakdownItemIds: [] }] });
    const shot = project.setups[0].shots[0];
    const shots: Shot[] = [
      { ...shot, storyboardImage: 'asset-sha256-a' },
      { ...shot, id: 'two' },
      { ...shot, id: 'three', status: 'omitted' },
    ];
    const next = { ...project, setups: [{ ...project.setups[0], shots }] };
    expect(stage(next, 'storyboard')).toMatchObject({ detail: '1 of 2 frames', progress: 0.5, action: 'Draw 1 frame' });
    expect(stage(next, 'shots')).toMatchObject({ detail: '2 shots', status: 'done' });
  });

  it('reports scenes that have no shots', () => {
    const project = blank({ scriptScenes: [{ id: 'a', sceneNumber: '1', heading: 'A', characterIds: [], breakdownItemIds: [] }, { id: 'b', sceneNumber: '2', heading: 'B', characterIds: [], breakdownItemIds: [] }] });
    expect(stage(project, 'shots')).toMatchObject({ detail: '1 shot · 1 scene without', progress: 0.5 });
  });

  it('counts ready shoot days', () => {
    const project = blank({ productionDays: [
      { id: 'd1', name: 'Day 1', date: '2027-01-02', crewCall: '07:00', scheduleBlockIds: ['x'] },
      { id: 'd2', name: 'Day 2', scheduleBlockIds: [] },
    ] });
    expect(stage(project, 'schedule')).toMatchObject({ detail: '1 of 2 days ready', progress: 0.5 });
  });

  it('uses client stages for client types', () => {
    const project = blank({ projectType: 'brand' });
    expect(deriveOverview(project, TODAY).stages.map((item) => item.title)).toEqual(['Brief', 'Concept', 'Shot list', 'Shoot plan', 'Delivery']);
    expect(nextSteps(project)).toMatchObject([{ id: 'brief', action: 'Fill in 6 brief fields' }]);
  });

  it('tracks concept approval and delivery', () => {
    const project = blank({
      projectType: 'event',
      brief: { concept: 'One take' },
      deliverables: [
        { id: '1', title: 'Film', status: 'delivered' },
        { id: '2', title: 'Cutdown', status: 'approved', dueDate: '2027-01-11' },
      ],
    });
    expect(stage(project, 'concept')).toMatchObject({ detail: 'Awaiting approval', progress: 0.5 });
    expect(stage(project, 'delivery')).toMatchObject({ detail: '1 of 2 delivered · due 2027-01-11', progress: 0.5 });
  });
});

describe('overview summaries', () => {
  it('puts every shot in one bucket and flags the ones past their day', () => {
    const project = blank();
    const shot = project.setups[0].shots[0];
    project.setups[0].shots = ['shot', 'cut', 'skipped', 'planned', 'loose', 'moved'].map((id) => ({
      ...shot, id, sceneNumber: id === 'loose' ? '10' : '2', status: id === 'shot' ? 'taken' : id === 'cut' ? 'omitted' : 'planned',
    }));
    const strip = (id: string) => ({ id: `strip-${id}`, kind: 'shots' as const, shotIds: [id] });
    project.scheduleBlocks = ['shot', 'cut', 'skipped', 'planned', 'moved'].map(strip);
    project.productionDays = [
      { id: 'old', name: 'Old', date: '2026-12-01', scheduleBlockIds: ['strip-shot', 'strip-skipped', 'strip-moved'], shotResults: [{ shotId: 'skipped', result: 'skipped', reason: 'Rain' }, { shotId: 'moved', result: 'skipped' }] },
      { id: 'new', name: 'New', date: '2027-01-05', scheduleBlockIds: ['strip-planned', 'strip-moved'] },
    ];
    const { shoot } = deriveOverview(project, TODAY);
    expect(shoot).toMatchObject({ total: 6, shot: 1, cut: 1, skipped: 1, planned: 2, unplanned: 1, overdue: 1 });
    expect(shoot.scenes.map((scene) => [scene.sceneNumber, scene.total])).toEqual([['2', 5], ['10', 1]]);
  });

  it('picks the next dated shoot day and only open overdue tasks', () => {
    const task = { id: 't', boardId: 'b', columnId: 'todo', title: 'Permit', assigneeIds: [], labels: [], checklist: [], order: 0, createdAt: TODAY };
    const result = deriveOverview(blank({
      productionDays: [
        { id: 'past', name: 'Past', date: '2026-12-01', scheduleBlockIds: [] },
        { id: 'later', name: 'Later', date: '2027-02-01', scheduleBlockIds: [] },
        { id: 'soon', name: 'Soon', date: '2026-12-28', scheduleBlockIds: [] },
      ],
      taskBoards: [{ id: 'b', title: 'B', columns: [{ id: 'done', title: 'Done', order: 1, isDone: true }] }],
      tasks: [
        { ...task, dueDate: '2026-12-01' },
        { ...task, id: 'finished', dueDate: '2026-12-01', columnId: 'done' },
        { ...task, id: 'future', dueDate: '2027-01-01' },
      ],
    }), TODAY);
    expect(result.upcomingDay?.id).toBe('soon');
    expect(result.overdueTasks.map((item) => item.id)).toEqual(['t']);
  });

  it('reads the key message for client work, falling back to the logline', () => {
    const storyBoard = { ...beats(0), logline: 'Logline' };
    expect(headlineOf(blank({ projectType: 'brand', storyBoard }))).toBe('Logline');
    expect(headlineOf(blank({ projectType: 'brand', storyBoard, brief: { keyMessage: 'Message' } }))).toBe('Message');
    expect(headlineOf(blank({ storyBoard, brief: { keyMessage: 'Message' } }))).toBe('Logline');
  });

  it('carries the logline into both places and always lands on the overview', () => {
    const brand = createProject({ title: 'B', projectType: 'brand', logline: '  Fresh bread daily  ' });
    expect(brand.brief?.keyMessage).toBe('Fresh bread daily');
    expect(brand.storyBoard?.logline).toBe('Fresh bread daily');
    expect(landingTab()).toBe('overview');
  });
});
