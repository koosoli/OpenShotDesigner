import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { createProject } from '../src/utils/projectLibrary';

const { PDFDocument, PDFName, PDFString } = createRequire(import.meta.url)('pdf-lib/dist/pdf-lib.js') as typeof import('pdf-lib');

test('rearranges individual folder pages and preserves omissions across a project round trip', async ({ page, browser }, testInfo) => {
  test.setTimeout(90_000);
  const project = createProject({ title: 'Folder page order' });
  project.productionFolder = { sections: ['productioncover', 'callsheets'], presentation: { contents: true, startPage: 10 } };
  project.productionDays = [
    { id: 'day-int', name: 'Interiors', date: '2026-12-10', crewCall: '08:00', plannedWrap: '17:00', scheduleBlockIds: [] },
    { id: 'day-ext', name: 'Night Exterior', date: '2026-12-11', crewCall: '19:30', plannedWrap: '04:00', scheduleBlockIds: [] },
  ];
  await page.goto('/');
  const projectChooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import project file' }).click();
  await (await projectChooser).setFiles({
    name: 'folder.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)),
  });
  await expect(page.getByRole('textbox', { name: 'Project title' })).toHaveValue(project.title);
  await page.getByRole('button', { name: 'Open the export and print studio' }).click();
  const studio = page.getByRole('dialog', { name: 'Export & Print Studio' });
  const appendix = await PDFDocument.create();
  const omittedPage = appendix.addPage([612, 792]);
  omittedPage.drawText('Appendix page one');
  omittedPage.node.set(PDFName.of('FixtureMarker'), PDFString.of('Omitted page object'));
  appendix.addPage([792, 612]).drawText('Appendix page two');
  const pdfChooser = page.waitForEvent('filechooser');
  await studio.getByRole('button', { name: 'Import PDFs', exact: true }).click();
  await (await pdfChooser).setFiles({
    name: 'Appendix.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await appendix.save()),
  });
  await expect(studio.getByRole('button', { name: 'Layout for Appendix.pdf' })).toBeVisible();
  await studio.getByRole('button', { name: 'Preview whole folder' }).click();
  const pageNumber = studio.getByRole('combobox', { name: 'Preview page' });
  await expect(pageNumber.getByRole('option')).toHaveCount(6);
  await studio.getByText('Arrange pages', { exact: true }).click();
  const list = studio.getByRole('list', { name: 'Pages in print order' });
  const secondAppendixPage = list.getByRole('button', { name: 'Preview Appendix.pdf · source page 2' });
  const interiorPage = list.getByRole('button', { name: 'Preview Call Sheet · Interiors · source page 1' });
  await secondAppendixPage.dragTo(interiorPage, { targetPosition: { x: 20, y: 4 } });
  await expect(list.getByRole('listitem').nth(1)).toContainText('12Appendix.pdf · source page 2');
  await list.getByRole('button', { name: 'Remove Call Sheet · Interiors · source page 1 from folder' }).click();
  await expect(pageNumber.getByRole('option')).toHaveCount(5);
  await list.getByRole('button', { name: 'Remove Appendix.pdf · source page 1 from folder' }).click();
  await expect(pageNumber.getByRole('option')).toHaveText([
    '10 · Production cover', '11 · Contents', '12 · Appendix.pdf', '13 · Call Sheet · Night Exterior',
  ]);
  await studio.getByRole('button', { name: 'Go to contents' }).click();
  await expect(studio.getByRole('img', { name: 'Page 2 of Production folder' })).toBeVisible();
  const download = page.waitForEvent('download');
  await studio.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const path = testInfo.outputPath('arranged-folder.pdf');
  await (await download).saveAs(path);
  const pdf = await PDFDocument.load(await readFile(path));
  expect(pdf.getPageCount()).toBe(4);
  expect(pdf.getPage(2).getSize()).toEqual({ width: 792, height: 612 });
  expect(pdf.context.enumerateIndirectObjects().some(([, object]) => object.toString().includes('Omitted page object'))).toBe(false);

  await studio.getByRole('button', { name: 'Close (Esc or click outside)', exact: true }).click();
  await page.getByRole('button', { name: 'Save project file', exact: true }).click();
  const saved = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Save project file format' }).getByRole('button', { name: 'Save', exact: true }).click();
  const osdPath = testInfo.outputPath('arranged-folder.osd');
  await (await saved).saveAs(osdPath);
  const fresh = await browser.newContext();
  try {
    const restored = await fresh.newPage();
    await restored.goto(new URL(page.url()).origin);
    const file = restored.waitForEvent('filechooser');
    await restored.getByRole('button', { name: 'Import project file' }).click();
    await (await file).setFiles(osdPath);
    await expect(restored.getByRole('textbox', { name: 'Project title' })).toHaveValue(project.title);
    await restored.getByRole('button', { name: 'Open the export and print studio' }).click();
    const print = restored.getByRole('dialog', { name: 'Export & Print Studio' });
    await print.getByRole('button', { name: 'Preview whole folder' }).click();
    const entries = print.getByRole('combobox', { name: 'Preview page' }).getByRole('option');
    await expect(entries).toHaveText(['10 · Production cover', '11 · Contents', '12 · Appendix.pdf', '13 · Call Sheet · Night Exterior']);
    await print.getByText('Arrange pages', { exact: true }).click();
    await print.getByRole('button', { name: 'Restore Appendix.pdf · source page 1' }).click();
    await expect(entries).toHaveText(['10 · Production cover', '11 · Contents', '12 · Appendix.pdf', '13 · Call Sheet · Night Exterior', '14 · Appendix.pdf']);
    await print.getByRole('button', { name: 'Move Appendix.pdf · source page 1 up' }).click();
    await expect(entries).toHaveText(['10 · Production cover', '11 · Contents', '12 · Appendix.pdf', '13 · Appendix.pdf', '14 · Call Sheet · Night Exterior']);
  } finally {
    await fresh.close();
  }
});
