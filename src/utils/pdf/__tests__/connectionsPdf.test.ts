import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { createExampleConnectionDiagram } from '../../../domain/connections';
import {
  buildConnectionsPdfFilename,
  createConnectionsDiagramPdf,
  createConnectionsPatchListPdf,
  createConnectionsPdf,
} from '../index';

const input = () => ({
  productionTitle: 'Connections Test',
  diagrams: [createExampleConnectionDiagram()],
});

describe('technical connections PDF', () => {
  it('renders a real diagram plus patch-list document', async () => {
    const bytes = await createConnectionsPdf(input());
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2);
  });

  it('diagram-only has fewer pages than the combined document', async () => {
    const both = await PDFDocument.load(await createConnectionsPdf(input()));
    const diagramOnly = await PDFDocument.load(await createConnectionsDiagramPdf(input()));
    const patchOnly = await PDFDocument.load(await createConnectionsPatchListPdf(input()));
    expect(diagramOnly.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(patchOnly.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(both.getPageCount()).toBe(diagramOnly.getPageCount() + patchOnly.getPageCount());
  });

  it('survives an empty diagram and corrupt logo bytes', async () => {
    const empty = createExampleConnectionDiagram();
    empty.devices = [];
    empty.cables = [];
    const bytes = await createConnectionsPdf({
      productionTitle: 'Empty',
      diagrams: [empty],
      logoPngBytes: new Uint8Array([1, 2, 3]),
    });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
  });

  it('builds distinct file names for diagram and patch list', () => {
    const diagram = buildConnectionsPdfFilename({ productionTitle: 'Show', diagramName: 'Main' });
    const patch = buildConnectionsPdfFilename({ productionTitle: 'Show', diagramName: 'Main', kind: 'patch-list' });
    expect(diagram).not.toBe(patch);
    expect(patch).toContain('patch-list');
    expect(diagram.endsWith('.pdf')).toBe(true);
  });
});
