import { PDFDocument, degrees } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { stampPacketPages } from '../packetPageStamp';
import { isFolderPresentation } from '../../../domain/printing/presentation';

async function pageTexts(doc: PDFDocument) {
  const task = getDocument({ data: await doc.save() });
  const pdf = await task.promise;
  const out: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    out.push(content.items.flatMap((item) => 'str' in item ? [item.str] : []).join(' '));
  }
  await task.destroy();
  return out;
}

describe('stampPacketPages', () => {
  it('stamps footer and watermark on every page, including rotated ones', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([595, 842]);
    doc.addPage([842, 595]).setRotation(degrees(90));
    await stampPacketPages(doc, { footerText: 'Confidential', watermarkText: 'draft' });
    for (const text of await pageTexts(doc)) {
      expect(text).toContain('Confidential');
      expect(text).toContain('DRAFT');
    }
  });
  it('can stamp only the first page', async () => {
    const doc = await PDFDocument.create();
    doc.addPage(); doc.addPage();
    await stampPacketPages(doc, { footerText: 'Only first', pages: 'first' });
    const [first, second] = await pageTexts(doc);
    expect(first).toContain('Only first');
    expect(second).not.toContain('Only first');
  });
  it('validates stamp settings', () => {
    expect(isFolderPresentation({ stamp: { footerText: 'a', logo: true, pages: 'first' } })).toBe(true);
    expect(isFolderPresentation({ stamp: { pages: 'some' } })).toBe(false);
    expect(isFolderPresentation({ stamp: { footerText: 'x'.repeat(500) } })).toBe(false);
  });
});
