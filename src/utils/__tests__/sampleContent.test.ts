import { describe, expect, it } from 'vitest';
import { SAMPLE_SCENES } from '../../constants/presets';
import {
  parseSampleScreenplay,
  buildExampleProductionFill,
  sampleMarksFor,
  samplePlanningMeta,
  sampleScheduleMeta,
  SAMPLE_DIALOGUE_SCREENPLAY,
  SAMPLE_NOIR_SCREENPLAY,
  SAMPLE_SCREENPLAY,
} from '../sampleContent';
import { createProject } from '../projectLibrary';
import { instantiateSampleSetup } from '../instantiateSampleSetup';
import type { SceneSetup } from '../../types';

const setupEntityIds = (setup: SceneSetup) => [
  setup.id,
  ...setup.shots.map(({ id }) => id),
  ...setup.elements.flatMap((element) => [
    element.id,
    ...('path' in element ? element.path?.map(({ id }) => id) ?? [] : []),
  ]),
  ...(setup.scriptMarks ?? []).map(({ id }) => id),
];

describe('instantiating bundled plans', () => {
  it('creates independent example projects with valid plan, screenplay and schedule links', () => {
    const first = createProject({ withSampleScenes: true });
    const second = createProject({ withSampleScenes: true });
    const ids = [...SAMPLE_SCENES, ...first.setups, ...second.setups].flatMap(setupEntityIds);
    expect(new Set(ids).size).toBe(ids.length);

    for (const project of [first, second]) {
      expect(project.activeSetupId).toBe(project.setups[0].id);
      for (const setup of project.setups) {
        expect(setup.scriptMarks).toHaveLength(setup.shots.length);
        for (const shot of setup.shots) {
          expect(setup.elements).toContainEqual(expect.objectContaining({
            id: shot.cameraId, type: 'camera', associatedShotId: shot.id,
          }));
          for (const actorId of shot.subjectActorIds ?? []) {
            expect(setup.elements).toContainEqual(expect.objectContaining({ id: actorId, type: 'actor' }));
          }
        }
        for (const mark of setup.scriptMarks ?? []) {
          expect(setup.shots.some((shot) => shot.id === mark.shotId)).toBe(true);
          expect(project.scriptLines?.some((line) => line.id === mark.startLineId)).toBe(true);
          expect(project.scriptLines?.some((line) => line.id === mark.endLineId)).toBe(true);
        }
      }
      const blocks = project.scheduleBlocks ?? [];
      expect(blocks.filter((block) => block.kind === 'setup').map((block) => block.setupId))
        .toEqual(project.setups.map(({ id }) => id));
      expect(blocks.filter((block) => block.kind === 'shots').flatMap((block) => block.shotIds))
        .toEqual(project.setups.map((setup) => setup.shots.at(-1)?.id));
    }
  });

  it('gives each insertion of the same template fresh IDs and independent data', () => {
    const template = SAMPLE_SCENES[0];
    const first = instantiateSampleSetup(template);
    const second = instantiateSampleSetup(template);
    const ids = [template, first.setup, second.setup].flatMap(setupEntityIds);
    expect(new Set(ids).size).toBe(ids.length);
    expect(first.ids.get(template.shots[0].id)).toBe(first.setup.shots[0].id);
    expect(second.ids.get(template.shots[0].id)).toBe(second.setup.shots[0].id);
    first.setup.gridSettings.size++;
    expect(second.setup.gridSettings.size).toBe(template.gridSettings.size);
  });
});

describe('starter template screenplay', () => {
  it('ships a short screenplay with valid lining for both templates', () => {
    const lines = parseSampleScreenplay();
    expect(lines.length).toBeGreaterThan(8);

    const dialogueMarks = sampleMarksFor('setup-dialogue-classic', lines, '1');
    const interrogationMarks = sampleMarksFor('setup-noir-interrogation', lines, '2');
    expect(dialogueMarks).toHaveLength(3);
    expect(interrogationMarks).toHaveLength(2);

    for (const mark of [...dialogueMarks, ...interrogationMarks]) {
      expect(lines.some((line) => line.id === mark.startLineId)).toBe(true);
      expect(lines.some((line) => line.id === mark.endLineId)).toBe(true);
    }
  });
});

describe('bundled template screenplays', () => {
  it('gives the noir interrogation its own dialogue-heavy screenplay', () => {
    const lines = parseSampleScreenplay('noir');
    expect(lines.some((line) => line.type === 'scene' && line.text.startsWith('INT. INTERROGATION ROOM'))).toBe(true);
    expect(lines.every((line) => !line.text.includes('INT. LIVING ROOM'))).toBe(true);

    let lastCue = '';
    let detectiveLines = 0;
    let suspectLines = 0;
    for (const line of lines) {
      if (line.type === 'character') lastCue = line.text.toUpperCase();
      if (line.type === 'dialogue' && lastCue === 'DETECTIVE') detectiveLines += 1;
      if (line.type === 'dialogue' && lastCue === 'SUSPECT') suspectLines += 1;
    }
    expect(detectiveLines).toBeGreaterThanOrEqual(5);
    expect(suspectLines).toBeGreaterThanOrEqual(5);
    expect(detectiveLines + suspectLines).toBeGreaterThanOrEqual(10);
    expect(lines.some((line) => line.type === 'parenthetical')).toBe(true);
  });

  it('lines each template against its own screenplay', () => {
    const dialogueLines = parseSampleScreenplay('dialogue');
    const noirLines = parseSampleScreenplay('noir');
    const dialogueMarks = sampleMarksFor('setup-dialogue-classic', dialogueLines, '1');
    const noirMarks = sampleMarksFor('setup-noir-interrogation', noirLines, '2');

    expect(dialogueMarks.length).toBeGreaterThan(0);
    expect(noirMarks.length).toBeGreaterThan(0);
    for (const [marks, pool] of [
      [dialogueMarks, dialogueLines],
      [noirMarks, noirLines],
    ] as const) {
      for (const mark of marks) {
        expect(pool.some((line) => line.id === mark.startLineId)).toBe(true);
        expect(pool.some((line) => line.id === mark.endLineId)).toBe(true);
      }
    }

    const noirShotIds = new Set(SAMPLE_SCENES[1].shots.map((shot) => shot.id));
    expect(new Set(noirMarks.map((mark) => mark.shotId))).toEqual(noirShotIds);
    const dialogueShotIds = new Set(SAMPLE_SCENES[0].shots.map((shot) => shot.id));
    expect(new Set(dialogueMarks.map((mark) => mark.shotId))).toEqual(dialogueShotIds);
  });

  it('keeps the combined sample screenplay as both scenes concatenated', () => {
    expect(SAMPLE_SCREENPLAY).toBe(SAMPLE_DIALOGUE_SCREENPLAY + SAMPLE_NOIR_SCREENPLAY);

    const lines = parseSampleScreenplay();
    const scenes = lines.filter((line) => line.type === 'scene');
    expect(scenes.map((scene) => scene.text)).toEqual(
      expect.arrayContaining([
        expect.stringContaining('INT. LIVING ROOM'),
        expect.stringContaining('INT. INTERROGATION ROOM'),
      ])
    );
    expect(scenes.map((scene) => scene.sceneNumber)).toContain('1');
    expect(scenes.map((scene) => scene.sceneNumber)).toContain('2');
  });
});

describe('sample schedule meta (template example data)', () => {
  const meta = sampleScheduleMeta();

  it('covers every schedule tab: days, blocks, calendar events and coverage', () => {
    expect(meta.productionDays.length).toBeGreaterThanOrEqual(2);
    expect(meta.scheduleBlocks.length).toBeGreaterThan(meta.productionDays.length);
    expect(meta.productionCalendarEvents.length).toBeGreaterThanOrEqual(3);
    expect(meta.coverageMatrix.cameraIds.length).toBeGreaterThanOrEqual(2);
    expect(meta.coverageMatrix.rowKeys.length).toBeGreaterThanOrEqual(2);
    expect(meta.people.some((p) => p.kind === 'crew')).toBe(true);
    expect(meta.people.some((p) => p.kind === 'cast')).toBe(true);
  });

  it('references only entities that exist in the bundled template scenes', () => {
    const templateIds = new Set(SAMPLE_SCENES.map((s) => s.id));
    const shotIds = new Set(SAMPLE_SCENES.flatMap((s) => s.shots.map((shot) => shot.id)));

    for (const block of meta.scheduleBlocks) {
      if (block.kind === 'setup') expect(templateIds.has(block.setupId)).toBe(true);
      if (block.kind === 'shots') {
        for (const id of block.shotIds) expect(shotIds.has(id)).toBe(true);
      }
    }
  });

  it('keeps day/block references intact and dates ISO-formatted', () => {
    const blockIds = new Set(meta.scheduleBlocks.map((b) => b.id));
    const iso = /^\d{4}-\d{2}-\d{2}$/;

    for (const day of meta.productionDays) {
      expect(day.scheduleBlockIds.length).toBeGreaterThan(0);
      for (const id of day.scheduleBlockIds) expect(blockIds.has(id)).toBe(true);
      if (day.date) expect(iso.test(day.date)).toBe(true);
    }
    for (const event of meta.productionCalendarEvents) {
      expect(iso.test(event.startDate)).toBe(true);
      expect(iso.test(event.endDate)).toBe(true);
      expect(event.endDate >= event.startDate).toBe(true);
    }
  });

  it('aligns coverage cells with the registered camera columns', () => {
    const { cameraIds, rowKeys, cells } = meta.coverageMatrix;
    for (const key of rowKeys) {
      for (const cameraId of Object.keys(cells[key] ?? {})) {
        expect(cameraIds.includes(cameraId)).toBe(true);
      }
    }
  });
});

describe('filling a cloned template scene', () => {
  it('remaps schedule ids and fills pages/casting against the clone', () => {
    const project = createProject({ title: 'Clone test' });
    const clone = structuredClone(SAMPLE_SCENES[0]);
    clone.id = 'setup-clone';
    clone.shots = clone.shots.map((shot) => ({ ...shot, id: `${shot.id}-clone` }));
    project.setups = [clone];
    project.activeSetupId = clone.id;
    project.scriptLines = parseSampleScreenplay('dialogue');
    project.scriptText = SAMPLE_DIALOGUE_SCREENPLAY;

    const { patch } = buildExampleProductionFill(project);
    const setupBlocks = (patch.scheduleBlocks ?? []).filter((block) => block.kind === 'setup');
    const shotBlocks = (patch.scheduleBlocks ?? []).filter((block) => block.kind === 'shots');
    expect(setupBlocks[0]).toMatchObject({ setupId: 'setup-clone' });
    expect(shotBlocks[0].shotIds[0]).toContain('-clone');
    expect(patch.scriptScenes?.[0].pageLengthEighths).toBeGreaterThan(0);
    expect(patch.castAssignments?.length).toBeGreaterThan(0);
    expect(patch.setups?.[0].elements.some((element) => element.type === 'actor' && !!element.characterId)).toBe(true);
  });
});

describe('sample planning meta (template example data)', () => {
  const meta = sampleScheduleMeta();
  const planning = samplePlanningMeta(meta.people);

  it('covers locations, run of show, task board, mood board and logistics', () => {
    expect(planning.locations.length).toBeGreaterThanOrEqual(2);
    expect(planning.runOfShowCues.length).toBeGreaterThanOrEqual(4);
    expect(planning.taskBoards.length).toBeGreaterThanOrEqual(1);
    expect(planning.tasks.length).toBeGreaterThanOrEqual(5);
    expect(planning.moodBoards.length).toBeGreaterThanOrEqual(1);
    expect(planning.logisticsContainers.length).toBeGreaterThanOrEqual(2);
    expect(planning.packedItems.length).toBeGreaterThanOrEqual(4);

    for (const board of planning.moodBoards) {
      expect(board.sections.length).toBeGreaterThan(0);
      expect(board.cards.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('generates unique ids across every new collection', () => {
    const ids = [
      ...planning.locations,
      ...planning.runOfShowCues,
      ...planning.taskBoards,
      ...planning.taskBoards.flatMap((b) => b.columns),
      ...planning.tasks,
      ...planning.tasks.flatMap((t) => t.checklist),
      ...planning.moodBoards,
      ...planning.moodBoards.flatMap((b) => b.sections),
      ...planning.moodBoards.flatMap((b) => b.cards),
      ...planning.logisticsContainers,
      ...planning.packedItems,
    ].map((entity) => entity.id);

    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('points tasks at existing boards, columns and sample people', () => {
    const boardsById = new Map(planning.taskBoards.map((board) => [board.id, board]));

    for (const task of planning.tasks) {
      const board = boardsById.get(task.boardId);
      expect(board).toBeDefined();
      expect(board!.columns.some((column) => column.id === task.columnId)).toBe(true);
      for (const assigneeId of task.assigneeIds) {
        expect(meta.people.some((person) => person.id === assigneeId)).toBe(true);
      }
      if (task.dueDate !== undefined) {
        expect(task.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }

    const doneColumns = new Set(
      planning.taskBoards.flatMap((board) =>
        board.columns.filter((column) => column.isDone).map((column) => `${board.id}:${column.id}`)
      )
    );
    for (const task of planning.tasks) {
      const isDone = doneColumns.has(`${task.boardId}:${task.columnId}`);
      expect(isDone === (task.completedAt !== undefined)).toBe(true);
    }
  });

  it('packs items only into registered containers', () => {
    const containerIds = new Set(planning.logisticsContainers.map((container) => container.id));
    expect(containerIds.size).toBe(planning.logisticsContainers.length);

    for (const item of planning.packedItems) {
      expect(containerIds.has(item.containerId)).toBe(true);
      expect(item.quantity).toBeGreaterThanOrEqual(1);
    }
  });

  it('keeps mood-board cards inside their board sections', () => {
    for (const board of planning.moodBoards) {
      const sectionIds = new Set(board.sections.map((section) => section.id));
      for (const card of board.cards) {
        expect(sectionIds.has(card.sectionId)).toBe(true);
      }
    }
  });

  it('orders run-of-show cues sequentially with valid times', () => {
    const orders = planning.runOfShowCues.map((cue) => cue.order).sort((a, b) => a - b);
    orders.forEach((order, index) => expect(order).toBe(index));

    for (const cue of planning.runOfShowCues) {
      if (cue.plannedStart !== undefined) {
        expect(cue.plannedStart).toMatch(/^\d{1,2}:\d{2}(:\d{2})?$/);
      }
      if (cue.plannedDurationSeconds !== undefined) {
        expect(cue.plannedDurationSeconds).toBeGreaterThan(0);
      }
    }
  });
});
