import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { renderSectionPdf, type SectionPdfContext } from '../exportStudio';
import type { Project, SceneSetup, ScriptLine } from '../../../types';

const lines = [
  { id: 'a', lineNumber: 1, type: 'scene', text: 'INT. ROOM - DAY', isSceneHeading: true },
  { id: 'b', lineNumber: 2, type: 'action', text: 'She sits.' },
] as unknown as ScriptLine[];
const setup = { id: 's1', name: 'S', sceneNumber: '1', elements: [], shots: [], scriptMarks: [
  { id: 'm', shotId: 'x', startLineId: 'b', endLineId: 'b', label: '1', color: '#2563eb' },
] } as unknown as SceneSetup;
const project = { id: 'p', title: 'Film', setups: [setup], scriptLines: lines } as unknown as Project;
const ctx = (scriptLinings: 'lined' | 'plain' | 'both'): SectionPdfContext => ({
  project, activeSetup: setup, scriptLines: lines, avScriptRows: [], allShots: [], scriptLinings,
});
const pages = async (mode: 'lined' | 'plain' | 'both') =>
  (await PDFDocument.load((await renderSectionPdf('linedscript', ctx(mode))).bytes)).getPageCount();

describe('screenplay linings option', () => {
  it('prints lined, unlined, or both one after the other', async () => {
    const lined = await renderSectionPdf('linedscript', ctx('lined'));
    const plain = await renderSectionPdf('linedscript', ctx('plain'));
    expect(lined.bytes.length).toBeGreaterThan(plain.bytes.length);
    expect(await pages('both')).toBe((await pages('lined')) + (await pages('plain')));
  });
});
