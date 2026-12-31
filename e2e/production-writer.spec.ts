import { expect, test, type Page } from '@playwright/test';
import { openFloorPlan, reloadAndReopen } from './workspace';
import { readFile } from 'node:fs/promises';
import { createProject } from '../src/utils/projectLibrary';

async function openWriter(page: Page) {
  await page.getByRole('button', { name: 'Open the export and print studio' }).click();
  await page.getByRole('button', { name: 'Single document', exact: true }).click();
  await page.getByRole('combobox', { name: 'Document', exact: true }).selectOption('noteofintent');
  await page.getByRole('button', { name: 'Open document editor', exact: true }).click();
  return page.getByRole('dialog', { name: 'Production documents' });
}

test('saves formatted production documents locally and round-trips them through an OSD file', async ({ page, browser }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByPlaceholder('Production title (e.g. The Long Walk Home)').fill('The rehearsal');
  await page.getByLabel(/Start with the example scenes/).uncheck();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await openFloorPlan(page);
  const writer = await openWriter(page);
  const intent = writer.getByRole('textbox', { name: 'Note of intent' });
  await writer.getByLabel('Document font').selectOption('serif');
  await expect(intent).toHaveCSS('font-family', /Times New Roman/);
  await intent.click();
  await page.keyboard.insertText('Why this film');
  await writer.getByRole('button', { name: 'Heading', exact: true }).click();
  await expect(intent.locator('h1')).toHaveText('Why this film');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await writer.getByRole('button', { name: 'Paragraph', exact: true }).click();
  await writer.getByRole('button', { name: 'Bold', exact: true }).click();
  await page.keyboard.insertText('The take begins in silence.');
  await expect(intent.locator('strong,b')).toHaveText('The take begins in silence.');
  await writer.getByRole('button', { name: 'Insert table', exact: true }).click();
  const table = intent.getByRole('table', { name: 'Document table' });
  await table.locator('thead th').first().fill('Location');
  await table.locator('tbody td').first().fill('Rehearsal hall');
  await writer.getByRole('button', { name: 'Add row', exact: true }).click();
  await expect(table.locator('tbody tr')).toHaveCount(2);
  await table.locator('tbody tr').last().locator('td').first().fill('Main stage');
  await writer.getByRole('button', { name: 'Production cover', exact: true }).click();
  const cover = writer.getByRole('textbox', { name: 'Production cover' });
  await cover.click();
  await page.keyboard.insertText('Winter unit');
  await writer.getByRole('button', { name: 'Subheading', exact: true }).click();
  await writer.getByRole('button', { name: 'Align center', exact: true }).click();
  await expect(cover.locator('h2')).toHaveText('Winter unit');
  await writer.getByLabel('Choose an image', { exact: true }).setInputFiles('src/assets/brand-icon.png');
  const image = cover.getByRole('img', { name: 'brand-icon.png' });
  await expect(image).toBeVisible();
  const figure = cover.locator('figure[data-block-kind="image"]');
  const resize = cover.getByRole('button', { name: 'Resize image' });
  await resize.scrollIntoViewIfNeeded();
  const corner = (await resize.boundingBox())!;
  await page.mouse.move(corner.x + 7, corner.y + 7);
  await page.mouse.down();
  await page.mouse.move(corner.x - 65, corner.y, { steps: 6 });
  await page.mouse.up();
  const imageWidth = await figure.getAttribute('data-width');
  expect(Number(imageWidth)).toBeLessThan(.65);
  await writer.getByRole('button', { name: 'Close document editor' }).click();

  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  await reloadAndReopen(page);
  const reopened = await openWriter(page);
  await expect(reopened.getByRole('textbox', { name: 'Note of intent' }).locator('h1')).toHaveText('Why this film');
  await expect(reopened.getByRole('textbox', { name: 'Note of intent' }).locator('strong')).toHaveText('The take begins in silence.');
  const document = page.waitForEvent('download');
  await reopened.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const pdfPath = testInfo.outputPath('note-of-intent.pdf');
  await (await document).saveAs(pdfPath);
  expect((await readFile(pdfPath)).subarray(0, 4).toString()).toBe('%PDF');
  await reopened.getByRole('button', { name: 'Production cover', exact: true }).click();
  await expect(reopened.getByRole('textbox', { name: 'Production cover' }).locator('h2')).toHaveText('Winter unit');
  const coverPdf = page.waitForEvent('download');
  await reopened.getByRole('button', { name: 'Download PDF', exact: true }).click();
  await (await coverPdf).saveAs(testInfo.outputPath('production-cover.pdf'));
  await reopened.getByRole('button', { name: 'Synopsis', exact: true }).click();
  await reopened.getByRole('textbox', { name: 'Synopsis' }).fill('The rehearsal becomes the story.');
  await reopened.getByRole('button', { name: 'Close document editor' }).click();
  await page.getByRole('button', { name: 'Close (Esc or click outside)', exact: true }).click();
  await page.getByRole('button', { name: 'Save project file', exact: true }).click();
  const save = page.getByRole('dialog', { name: 'Save project file format' });
  await expect(save.getByRole('radio', { name: /\.osd package/ })).toBeChecked();
  const pendingFile = page.waitForEvent('download');
  await save.getByRole('button', { name: 'Save', exact: true }).click();
  const projectFile = await pendingFile;
  expect(projectFile.suggestedFilename()).toMatch(/\.osd$/);
  const osdPath = testInfo.outputPath('the-rehearsal.osd');
  await projectFile.saveAs(osdPath);

  // A separate browser context cannot recover this production from IndexedDB.
  const freshContext = await browser.newContext();
  try {
    const freshPage = await freshContext.newPage();
    await freshPage.goto(new URL(page.url()).origin);
    const chooser = freshPage.waitForEvent('filechooser');
    await freshPage.getByRole('button', { name: 'Import project file', exact: true }).click();
    await (await chooser).setFiles(osdPath);
    await expect(freshPage.getByRole('textbox', { name: 'Project title' })).toHaveValue('The rehearsal');
    const imported = await openWriter(freshPage);
    const importedIntent = imported.getByRole('textbox', { name: 'Note of intent' });
    await expect(importedIntent.locator('h1')).toHaveText('Why this film');
    await expect(importedIntent.locator('strong')).toHaveText('The take begins in silence.');
    await expect(importedIntent.getByRole('table', { name: 'Document table' })).toContainText('Main stage');
    await expect(imported.getByLabel('Document font')).toHaveValue('serif');
    await imported.getByRole('button', { name: 'Production cover', exact: true }).click();
    const importedCover = imported.getByRole('textbox', { name: 'Production cover' }).locator('h2');
    await expect(importedCover).toHaveText('Winter unit');
    await expect(importedCover).toHaveCSS('text-align', 'center');
    await expect(imported.getByRole('img', { name: 'brand-icon.png' })).toBeVisible();
    await expect(imported.getByRole('textbox', { name: 'Production cover' }).locator('figure')).toHaveAttribute('data-width', imageWidth!);
    await imported.getByRole('button', { name: 'Close document editor' }).click();
    await freshPage.getByRole('button', { name: 'Close (Esc or click outside)', exact: true }).click();
    await freshPage.getByRole('navigation', { name: 'Production navigator' }).getByRole('button', { name: 'Open Documents' }).click();
    await expect(freshPage.getByRole('textbox', { name: 'Production cover' })).toContainText('Winter unit');
    await freshPage.getByRole('button', { name: 'Synopsis', exact: true }).click();
    await expect(freshPage.getByRole('textbox', { name: 'Synopsis' })).toContainText('The rehearsal becomes the story.');
  } finally {
    await freshContext.close();
  }
});

test('applies an editable cover template and keeps it in the portable project', async ({ page, browser }, testInfo) => {
  const project = { ...createProject({ title: 'Evening tide' }), director: 'Rae Vale', productionCompany: 'Harbour Unit' };
  await page.goto('/');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import project file', exact: true }).click();
  await (await chooser).setFiles({
    name: 'evening-tide.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)),
  });
  await expect(page.getByRole('textbox', { name: 'Project title' })).toHaveValue(project.title);
  const openDocuments = (target: Page) => target.getByRole('navigation', { name: 'Production navigator' })
    .getByRole('button', { name: 'Open Documents' }).click();
  await openDocuments(page);
  const cover = page.getByRole('textbox', { name: 'Production cover' });
  await page.getByText('Pitch cover', { exact: true }).click();
  await page.getByRole('button', { name: 'Use template', exact: true }).click();
  await expect(cover.locator('h1')).toHaveText(project.title);
  await expect(cover).toContainText('A film by Rae Vale');
  await expect(page.getByLabel('Document font')).toHaveValue('serif');
  await expect(page.locator('[data-cover-style="pitch"]').filter({ has: cover })).toBeVisible();
  await page.getByText('Crew packet', { exact: true }).click();
  await page.getByRole('button', { name: 'Use template', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(cover.locator('h2')).toHaveText('Film proposal');
  await cover.locator('h2').click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' · First draft');
  await expect(cover.locator('h2')).toHaveText('Film proposal · First draft');
  await page.getByRole('button', { name: 'Apply layout only', exact: true }).click();
  await expect(page.locator('[data-cover-style="crew"]').filter({ has: cover })).toBeVisible();
  await expect(cover.locator('h2')).toHaveText('Film proposal · First draft');
  await page.getByText('Pitch cover', { exact: true }).click();
  await page.getByRole('button', { name: 'Apply layout only', exact: true }).click();
  const pdf = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  await (await pdf).saveAs(testInfo.outputPath('cover-template.pdf'));

  await page.getByRole('button', { name: 'Save project file', exact: true }).click();
  const saved = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Save project file format' }).getByRole('button', { name: 'Save', exact: true }).click();
  const path = testInfo.outputPath('cover-template.osd');
  await (await saved).saveAs(path);
  const fresh = await browser.newContext();
  try {
    const restored = await fresh.newPage();
    await restored.goto(new URL(page.url()).origin);
    const file = restored.waitForEvent('filechooser');
    await restored.getByRole('button', { name: 'Import project file' }).click();
    await (await file).setFiles(path);
    await expect(restored.getByRole('textbox', { name: 'Project title' })).toHaveValue(project.title);
    await openDocuments(restored);
    const reloaded = restored.getByRole('textbox', { name: 'Production cover' });
    await expect(reloaded.locator('h2')).toHaveText('Film proposal · First draft');
    await expect(reloaded).toContainText('Harbour Unit');
    await expect(restored.getByLabel('Document font')).toHaveValue('serif');
    await expect(restored.locator('[data-cover-style="pitch"]').filter({ has: reloaded })).toBeVisible();
  } finally {
    await fresh.close();
  }
});
