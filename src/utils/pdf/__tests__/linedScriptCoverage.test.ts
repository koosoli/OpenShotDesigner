import { writeFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { CoverageView } from '../../../domain/script/coverage';
import { createLinedScriptPdf } from '../linedScriptPdf';

const input = {
  productionTitle: 'Coverage',
  generatedAt: new Date('2026-01-01T00:00:00Z'),
  lines: [
    { id: 's', type: 'scene', text: 'INT. LOFT - NIGHT' },
    { id: 'a', type: 'action', text: 'Jenna steps closer to the window and looks down at the street for a very long moment before turning away.' },
    { id: 'c', type: 'character', text: 'JENNA' },
    { id: 'd', type: 'dialogue', text: 'Stop it, Reggie. I mean it.' },
  ],
  marks: [
    { startLineId: 'a', endLineId: 'd', label: '1A', color: '#0284c7' },
    { startLineId: 'a', endLineId: 'a', startOffset: 6, endOffset: 80, label: '1B', color: '#dc2626' },
  ],
};

describe('lined script PDF coverage', () => {
  it('prints highlights, lines, both or neither', async () => {
    const sizes = new Map<CoverageView, number>();
    for (const coverage of ['both', 'highlights', 'lines', 'none'] as const) {
      const bytes = await createLinedScriptPdf({ ...input, coverage });
      if (process.env.COVERAGE_PDF_OUT && coverage !== 'none') writeFileSync(`${process.env.COVERAGE_PDF_OUT}-${coverage}.pdf`, bytes);
      expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
      sizes.set(coverage, bytes.length);
    }
    expect(sizes.get('both')).toBeGreaterThan(sizes.get('lines')!);
    expect(sizes.get('both')).toBeGreaterThan(sizes.get('highlights')!);
    expect(sizes.get('highlights')).toBeGreaterThan(sizes.get('none')!);
  });
});
