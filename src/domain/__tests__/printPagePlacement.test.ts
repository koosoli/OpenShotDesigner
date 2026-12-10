import { describe, expect, it } from 'vitest';
import { fitPagePlacement, insertPrintSection, printPageOffset } from '../printing/pagePlacement';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber } from 'pdf-lib';
import { formatPdfPage, placePdfContent } from '../../utils/pdf/pagePlacement';
import { paperLayout, updatePrintPageLayout } from '../printing/pageLayout';

describe('production folder composition', () => {
  it('stores and clears individual sheet overrides without changing another sheet', () => {
    const first = updatePrintPageLayout(undefined, 'calendar', 1, { orientation: 'portrait' });
    const second = updatePrintPageLayout(first, 'calendar', 2, { scale: .8 });
    expect(updatePrintPageLayout(second, 'calendar', 1, {})).toEqual({ calendar: { '2': { scale: .8 } } });
    expect(first.calendar['1']).toEqual({ orientation: 'portrait' });
  });

  it('fits a landscape drawing into portrait paper and recognizes rotated sources', () => {
    expect(paperLayout(800, 600, 0, { orientation: 'portrait', scale: .8 }))
      .toMatchObject({ paperWidth: 600, paperHeight: 800, scale: expect.closeTo(.6) });
    expect(paperLayout(600, 800, 90, { orientation: 'landscape' }).swap).toBe(false);
  });

  it('centers content and remaps link rectangles after changing a sheet orientation', async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([800, 600]);
    page.drawText('Timeline');
    const link = pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [100, 100, 200, 200] });
    page.node.addAnnot(pdf.context.register(link));
    formatPdfPage(page, { orientation: 'portrait' });
    const output = (await PDFDocument.load(await pdf.save())).getPage(0);
    expect(output.getSize()).toEqual({ width: 600, height: 800 });
    const rect = output.node.Annots()?.lookup(0, PDFDict).lookup(PDFName.of('Rect'), PDFArray);
    expect(Array.from({ length: 4 }, (_, index) => rect?.lookup(index, PDFNumber).asNumber()))
      .toEqual([75, 250, 150, 325]);
  });
  it('inserts a new section or moves an existing section at the chosen insertion slot', () => {
    const order = ['cover', 'equipment', 'calendar'];
    expect(insertPrintSection(order, 'note', 1)).toEqual(['cover', 'note', 'equipment', 'calendar']);
    expect(insertPrintSection(order, 'calendar', 0)).toEqual(['calendar', 'cover', 'equipment']);
    expect(insertPrintSection(order, 'cover', 3)).toEqual(['equipment', 'calendar', 'cover']);
    expect(order).toEqual(['cover', 'equipment', 'calendar']);
  });

  it('fits a section within the sheet and translates top-left coordinates to PDF coordinates', () => {
    expect(fitPagePlacement({ x: .9, y: -.2, scale: .5 })).toEqual({ x: .5, y: 0, scale: .5 });
    const offset = printPageOffset({ x: .1, y: .2, scale: .5 }, 800, 600);
    expect(offset).toMatchObject({ x: 80, scale: .5 });
    expect(offset.y).toBeCloseTo(180);
  });

  it('keeps the original paper size and moves link hit areas with the placed content', async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([600, 800]);
    const link = pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [100, 100, 200, 200] });
    page.node.addAnnot(pdf.context.register(link));
    placePdfContent(page, { x: .25, y: .25, scale: .5 });
    expect(page.getSize()).toEqual({ width: 600, height: 800 });
    const copied = page.node.Annots()?.lookup(0);
    expect(copied).toBeInstanceOf(PDFDict);
    const rect = (copied as PDFDict).lookup(PDFName.of('Rect'), PDFArray);
    expect(Array.from({ length: 4 }, (_, index) => rect.lookup(index, PDFNumber).asNumber())).toEqual([200, 250, 250, 300]);
  });
});
