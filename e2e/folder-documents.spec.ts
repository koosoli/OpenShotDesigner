import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { strToU8, zipSync } from 'fflate';
import { openWorkspace, openFloorPlan } from './workspace';

const { PDFDocument } = createRequire(import.meta.url)('pdf-lib/dist/pdf-lib.js') as typeof import('pdf-lib');
const word = {
  name: 'Treatment.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  buffer: Buffer.from(zipSync({ 'word/document.xml': strToU8(
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Arrive before dawn</w:t></w:r></w:p></w:body></w:document>',
  ) })),
};
const canvas = {
  name: 'Blocking.canvas', mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({ nodes: [
    { id: 'a', type: 'text', text: 'A', x: -200, y: 0, width: 120, height: 90 },
    { id: 'b', type: 'link', url: 'https://example.invalid/', x: 50, y: 0, width: 120, height: 90 },
  ], edges: [{ fromNode: 'a', toNode: 'b' }] })),
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Production title', { exact: true }).fill('External files');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await openFloorPlan(page);
});

test('append editable Word text without replacing the existing draft', async ({ page }) => {
  await openWorkspace(page, 'Documents');
  await page.getByRole('button', { name: 'Synopsis', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Synopsis' });
  await editor.fill('Scene 1');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Append Word' }).click();
  await (await chooser).setFiles(word);
  await expect(editor).toContainText('Arrive before dawn');
  await expect(editor).toContainText('Scene 1');
});

test('merge selected pages and restore Word, Canvas and merged PDFs from a portable OSD', async ({ page, browser }, testInfo) => {
  test.setTimeout(90000);
  await openWorkspace(page, 'Documents');
  await page.getByRole('button', { name: 'Synopsis', exact: true }).click();
  const append = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Append Word' }).click();
  await (await append).setFiles(word);
  await expect(page.getByRole('textbox', { name: 'Synopsis' })).toContainText('Arrive before dawn');
  await openWorkspace(page, 'Floor plan');
  await page.getByRole('button', { name: 'Open the export and print studio' }).click();
  const studio = page.getByRole('dialog', { name: 'Export & Print Studio' });
  const chooser = page.waitForEvent('filechooser');
  await studio.getByRole('button', { name: 'Import Word or Canvas' }).click();
  await (await chooser).setFiles([word, canvas]);
  await expect(studio.getByRole('img', { name: 'Page 1 of Treatment.pdf' })).toBeVisible();
  await studio.getByRole('button', { name: 'Layout for Blocking.pdf' }).click();
  await expect(studio.getByRole('img', { name: 'Page 1 of Blocking.pdf' })).toBeVisible();
  const pdf = await PDFDocument.create();
  pdf.addPage([200, 300]);
  pdf.addPage([400, 200]);
  await studio.getByRole('button', { name: 'Merge PDFs' }).click();
  const merger = page.getByRole('dialog', { name: 'Merge PDFs' });
  await merger.getByLabel('Add an imported PDF').selectOption({ index: 1 });
  await expect(merger.getByLabel('Pages from Treatment.pdf')).toBeVisible();
  await merger.getByLabel('Files to merge').setInputFiles([
    { name: 'Vendor.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) }, canvas,
  ]);
  await merger.getByRole('button', { name: 'Move Vendor.pdf up' }).click();
  await merger.getByLabel('Pages from Vendor.pdf').fill('3');
  await expect(merger.getByRole('button', { name: 'Download PDF' })).toBeDisabled();
  await merger.getByLabel('Pages from Vendor.pdf').fill('2');
  await merger.getByLabel('PDF name').fill('Handout');
  const download = page.waitForEvent('download');
  await merger.getByRole('button', { name: 'Download PDF' }).click();
  const result = await PDFDocument.load(await readFile(await (await download).path()));
  expect(result.getPageCount()).toBe(3);
  expect(result.getPage(0).getWidth()).toBe(400);
  expect(result.getPage(2).getWidth()).toBe(1191);
  await merger.getByRole('button', { name: 'Add to production folder' }).click();
  await expect(studio.getByRole('img', { name: 'Page 1 of Handout.pdf' })).toBeVisible();
  await expect(studio.getByRole('combobox', { name: 'Preview page' }).getByRole('option')).toHaveCount(3);
  await studio.getByRole('button', { name: 'Close (Esc or click outside)' }).click();
  await page.getByRole('button', { name: 'Save project file', exact: true }).click();
  const saved = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Save project file format' }).getByRole('button', { name: 'Save', exact: true }).click();
  const path = testInfo.outputPath('external-files.osd');
  await (await saved).saveAs(path);

  const fresh = await browser.newContext();
  try {
    const restored = await fresh.newPage();
    await restored.goto(new URL(page.url()).origin);
    const picker = restored.waitForEvent('filechooser');
    await restored.getByRole('button', { name: 'Import project file' }).click();
    await (await picker).setFiles(path);
    await expect(restored.getByRole('textbox', { name: 'Project title' })).toHaveValue('External files');
    await restored.getByRole('button', { name: 'Open the export and print studio' }).click();
    const folder = restored.getByRole('dialog', { name: 'Export & Print Studio' });
    for (const name of ['Treatment.pdf', 'Blocking.pdf', 'Handout.pdf']) {
      await folder.getByRole('button', { name: `Layout for ${name}` }).click();
      await expect(folder.getByRole('img', { name: `Page 1 of ${name}` })).toBeVisible();
    }
    await folder.getByRole('button', { name: 'Merge PDFs' }).click();
    const reopened = restored.getByRole('dialog', { name: 'Merge PDFs' });
    await reopened.getByLabel('Add an imported PDF').selectOption({ index: 3 });
    await expect(reopened.getByLabel('Pages from Handout.pdf')).toBeVisible();
    const second = restored.waitForEvent('download');
    await reopened.getByRole('button', { name: 'Download PDF' }).click();
    const copy = await PDFDocument.load(await readFile(await (await second).path()));
    expect(copy.getPages().map(p => p.getSize())).toEqual(result.getPages().map(p => p.getSize()));
    await reopened.getByRole('button', { name: 'Close merger' }).click();
    await folder.getByRole('button', { name: 'Close (Esc or click outside)' }).click();
    await openWorkspace(restored, 'Documents');
    await restored.getByRole('button', { name: 'Synopsis', exact: true }).click();
    await expect(restored.getByRole('textbox', { name: 'Synopsis' }).locator('strong')).toHaveText('Arrive before dawn');
  } finally { await fresh.close(); }
});
