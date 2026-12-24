import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { createProject } from '../../projectLibrary';
import { createClientSectionPdf, type ClientSection } from '../clientPdfs';
import { createShotListPdf, shotListRowsFromSetups } from '../shotListPdf';

const sections: ClientSection[] = ['overview', 'brief', 'storybeats', 'bible', 'interviews', 'delivery'];
const long = 'A long line of planning text with emoji 🎬 that has to wrap. '.repeat(20);

describe('story and client PDFs', () => {
  it('renders every section for an empty and a full project', async () => {
    const empty = createProject({ title: 'Spot' });
    const full = {
      ...empty,
      brief: { client: 'Acme', goal: long, brandColors: ['#ff0000'], approval: { by: 'Jo', date: '2026-12-01' } },
      storyBoard: {
        logline: long, acts: [{ id: 'a', title: 'One', x: 0, y: 0, width: 2600, height: 900 }],
        beats: Array.from({ length: 30 }, (_, i) => ({ id: `b${i}`, title: long, notes: long, x: (i % 10) * 260, y: 50 + Math.floor(i / 10) * 200 })),
        links: [{ id: 'l', from: 'b0', to: 'b11' }, { id: 'm', from: 'b12', to: 'b2' }],
      },
      worldNotes: [{ id: 'w', title: 'Town', body: long }],
      referenceLinks: [{ id: 'r', title: 'Ref', url: 'https://example.com' }],
      interviews: [{ id: 'i', name: 'Ana', questions: Array.from({ length: 14 }, (_, i) => ({ id: `q${i}`, text: long, section: 'Start', mustAsk: true, asked: true })) }],
      onCamera: [{ id: 'o', name: 'Ana', release: 'signed' as const }],
      deliverables: Array.from({ length: 60 }, (_, i) => ({ id: `d${i}`, title: `Cut ${i}`, status: 'todo' as const, notes: long })),
    };
    for (const project of [empty, full]) {
      for (const section of sections) {
        const pdf = await PDFDocument.load(await createClientSectionPdf(section, { project, productionTitle: 'Spot' }));
        expect(pdf.getPageCount()).toBeGreaterThan(0);
        if (section === 'overview') expect(pdf.getPageCount()).toBe(1);
      }
    }
  });

  it('adds the script column to shot list rows only when asked', async () => {
    const setup = createProject({ title: 'Spot' }).setups[0];
    const shots = [{ ...setup.shots[0], id: 's', scriptLineId: 'l' }];
    const rows = shotListRowsFromSetups([{ ...setup, shots }], { marks: [], lines: [{ id: 'l', type: 'action', text: 'She runs.', lineNumber: 1 }] });
    expect(rows[0].script).toBe('She runs.');
    expect((await createShotListPdf({ productionTitle: 'Spot', rows })).length).toBeGreaterThan(0);
  });
});
