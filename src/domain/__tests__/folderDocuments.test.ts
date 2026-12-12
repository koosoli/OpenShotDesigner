import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { wordBlocks } from '../productionWriting/wordImport';
import { isProductionDocuments } from '../productionWriting/validation';
import { cardAnchor, parseCanvas } from '../printing/jsonCanvas';
import { mergePageIndices } from '../printing/mergePages';
import { mergeDocuments } from '../../utils/pdf/folderDocuments';
import { canvasPdf } from '../../utils/pdf/jsonCanvasPdf';

const docx = (body: string) => zipSync({ 'word/document.xml': strToU8(
  `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
) });

describe('Word dossier import', () => {
  it('retains rich runs, paragraph alignment, breaks and rectangular editable tables', () => {
    const blocks = wordBlocks(docx(`
      <w:p><w:pPr><w:pStyle w:val="Heading1"/><w:jc w:val="center"/></w:pPr>
        <w:r><w:rPr><w:b/><w:i w:val="0"/></w:rPr><w:t>Cast &amp; crew</w:t></w:r>
        <w:r><w:rPr><w:i/></w:rPr><w:br/><w:t>Night unit</w:t></w:r></w:p>
      <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Call</w:t></w:r></w:p></w:tc></w:tr>
        <w:tr><w:tc/><w:tc><w:p><w:r><w:t>18:30</w:t></w:r></w:p></w:tc></w:tr></w:tbl>`));
    expect(blocks[0]).toEqual({ kind: 'heading', align: 'center', runs: [
      { text: 'Cast & crew', bold: true }, { text: '\nNight unit', italic: true },
    ] });
    expect(blocks[1]).toMatchObject({ kind: 'table', rows: [['Call', ''], ['', '18:30']] });
    expect(isProductionDocuments({ notes: blocks })).toBe(true);
  });
  it('rejects broken packages and image-only documents instead of adding empty pages', () => {
    expect(() => wordBlocks(new Uint8Array())).toThrow(/docx/);
    expect(() => wordBlocks(docx('<w:p><w:r><w:drawing/></w:r></w:p>'))).toThrow(/No readable/);
  });
});

describe('JSON Canvas snapshots', () => {
  const nodes = [
    { id: 'a', type: 'text', x: -300, y: -50, width: 200, height: 100, text: 'Scene one', color: '3' },
    { id: 'b', type: 'file', x: 100, y: 0, width: 200, height: 100, file: 'plan.png' },
  ];
  const edges = [{ fromNode: 'a', toNode: 'b', label: 'Next' }];
  it('positions negative coordinates and anchors connectors to sides', () => {
    const board = parseCanvas({ nodes, edges });
    expect(board).toMatchObject({ width: 600, height: 150, x: -300, y: -50 });
    const { from, to } = board.links[0];
    expect(cardAnchor(from, to)).toEqual({ x: -100, y: 0 });
    expect(cardAnchor(to, from, 'bottom')).toEqual({ x: 200, y: 100 });
  });
  it('keeps long notes available beyond the overview', async () => {
    const bytes = await canvasPdf({ nodes: [{ ...nodes[0], text: 'Scene\n'.repeat(100) }, nodes[1]], edges }, 'Board');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(1);
    expect(doc.getPage(0).getWidth()).toBeGreaterThan(doc.getPage(0).getHeight());
  });
  it('rejects dangling edges, duplicate identifiers and invalid geometry', () => {
    expect(() => parseCanvas({ nodes: nodes.slice(1), edges })).toThrow(/missing/);
    expect(() => parseCanvas({ nodes: [...nodes, nodes[0]] })).toThrow(/ID/);
    expect(() => parseCanvas({ nodes: [{ ...nodes[0], width: -1 }] })).toThrow(/size/);
  });
});

describe('PDF merger', () => {
  it('handles ranges, reordered selections and repeated pages', () => {
    expect(mergePageIndices('4, 1–3, 1', 4)).toEqual([3, 0, 1, 2, 0]);
    expect(mergePageIndices('', 2)).toEqual([0, 1]);
    for (const range of ['1-4', '0', '2-1', '1,,3', '2.5', 'x']) expect(() => mergePageIndices(range, 3)).toThrow();
  });
  it('preserves selected page sizes across source files without adding a cover or folios', async () => {
    const first = await PDFDocument.create();
    first.addPage([100, 200]);
    first.addPage([200, 100]);
    const second = await PDFDocument.create();
    second.addPage([300, 400]);
    const bytes = await mergeDocuments([{ document: first, range: '2' }, { document: second, range: '' }], 'Handout');
    const output = await PDFDocument.load(bytes);
    expect(output.getTitle()).toBe('Handout');
    expect(output.getPages().map(page => page.getSize())).toEqual([{ width: 200, height: 100 }, { width: 300, height: 400 }]);
  });
});
