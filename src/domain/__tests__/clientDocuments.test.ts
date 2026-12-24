import { describe, expect, it } from 'vitest';
import { createProject } from '../../utils/projectLibrary';
import { beatOutline, clientPlanFolder } from '../printing/clientDocuments';
import { isProductionFolder } from '../printing/productionFolder';
import { BEAT_HEIGHT, BEAT_WIDTH } from '../story/logic';
import { layoutBoardPages } from '../story/printLayout';
import type { StoryBoard } from '../story/types';

const board: StoryBoard = {
  acts: [{ id: 'a', title: 'Act 1', x: 0, y: 0, width: 3000, height: 1200 }],
  beats: Array.from({ length: 24 }, (_, i) => ({ id: `b${i}`, title: `Beat ${i}`, notes: 'private', x: 20 + (i % 8) * 370, y: 60 + Math.floor(i / 8) * 400 })),
  links: [{ id: 'l', from: 'b0', to: 'b1' }],
};

describe('client documents', () => {
  it('splits a large board into pages that never cut a beat card', () => {
    const { scale, tiles } = layoutBoardPages(board, { width: 750, height: 420 });
    expect(scale).toBeGreaterThanOrEqual(0.45);
    expect(tiles.length).toBeGreaterThan(1);
    for (const beat of board.beats) {
      expect(tiles.filter((t) => beat.x >= t.x && beat.x + BEAT_WIDTH <= t.x + t.width
        && beat.y >= t.y && beat.y + BEAT_HEIGHT <= t.y + t.height)).toHaveLength(1);
    }
    expect(layoutBoardPages({ acts: [], beats: [], links: [] }, { width: 1, height: 1 }).tiles).toEqual([]);
  });

  it('breaks pages between acts rather than through them', () => {
    const acts = [0, 1, 2, 3].map((i) => ({ id: `a${i}`, title: `Act ${i}`, x: i * 552, y: 0, width: 520, height: 520 }));
    const { tiles } = layoutBoardPages({ acts, beats: [], links: [] }, { width: 770, height: 420 });
    for (const act of acts) {
      expect(tiles.filter((t) => act.x >= t.x && act.x + act.width <= t.x + t.width)).toHaveLength(1);
    }
  });

  it('leaves notes and open threads out of a client-safe outline', () => {
    const project = { ...createProject({ title: 'Spot' }), storyBoard: board };
    expect(beatOutline(project).openThreads.length).toBeGreaterThan(0);
    const safe = beatOutline(project, { clientSafe: true });
    expect(safe.openThreads).toEqual([]);
    expect(JSON.stringify(safe)).not.toContain('private');
    expect(safe.acts[0].beats[0].leadsTo).toEqual(['Beat 1']);
  });

  it('builds a valid client plan from what exists, without crew paperwork', () => {
    const project = { ...createProject({ title: 'Spot' }), storyBoard: board, deliverables: [{ id: 'd', title: 'Hero film', status: 'todo' as const }] };
    const folder = clientPlanFolder(project);
    expect(isProductionFolder(folder)).toBe(true);
    expect(folder.sections).toEqual(expect.arrayContaining(['overview', 'storybeats', 'delivery']));
    for (const excluded of ['crew', 'callsheets', 'productionnotes', 'budgetreport']) expect(folder.sections).not.toContain(excluded);
  });
});
