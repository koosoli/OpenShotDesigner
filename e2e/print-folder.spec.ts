import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { createProject } from '../src/utils/projectLibrary';

const { PDFDocument } = createRequire(import.meta.url)('pdf-lib/dist/pdf-lib.js') as typeof import('pdf-lib');

test('prints selected call sheets with the daily timeline', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const fixture = createProject({ title: 'Two shooting days' });
  fixture.productionDays = [
    { id: 'day-int', name: 'Interiors', date: '2026-12-10', crewCall: '08:00', plannedWrap: '17:00', scheduleBlockIds: [] },
    { id: 'day-ext', name: 'Night Exterior', date: '2026-12-11', crewCall: '19:30', plannedWrap: '04:00', scheduleBlockIds: [] },
  ];
  await page.goto('/');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import project file' }).click();
  await (await chooser).setFiles({
    name: 'shooting-days.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture)),
  });
  const navigator = page.getByRole('navigation', { name: 'Production navigator' });
  await navigator.getByRole('button', { name: 'Open Timeline', exact: true }).click();
  await expect(page.getByRole('button', { name: /Night Exterior: start 19:30, wrap 04:00 next day/ })).toBeVisible();
  await expect(page.locator('time[datetime="2026-12-10"]')).toBeVisible();
  await expect(page.locator('time[datetime="2026-12-11"]')).toBeVisible();

  await page.getByRole('button', { name: 'Open the export and print studio' }).click();
  const studio = page.getByRole('dialog', { name: 'Export & Print Studio' });
  for (const section of ['Production cover', 'Floor Plan Blueprint', 'Shot List', 'Equipment List', 'Storyboard']) {
    await studio.getByRole('button', { name: `Remove ${section}`, exact: true }).click();
  }
  await studio.getByRole('checkbox', { name: 'Timeline', exact: true }).check();
  await studio.getByRole('checkbox', { name: 'List', exact: true }).uncheck();
  await studio.getByRole('button', { name: 'Add Call Sheets', exact: true }).click();
  await studio.getByRole('checkbox', { name: /Interiors/ }).uncheck();
  await expect(studio.getByRole('checkbox', { name: /Night Exterior/ })).toBeChecked();
  await expect(studio.getByRole('img', { name: 'Page 1 of Call Sheets' })).toBeVisible({ timeout: 20_000 });
  const downloaded = page.waitForEvent('download');
  await studio.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const path = testInfo.outputPath('selected-call-sheets.pdf');
  await (await downloaded).saveAs(path);
  expect((await PDFDocument.load(await readFile(path))).getPageCount()).toBe(2);
});

test('downloads a production folder in the selected order with a visual calendar', async ({ page, browser }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const fixture = createProject({ title: 'Calendar layout' });
  fixture.productionDocuments = {
    cover: [
      { kind: 'heading', runs: [{ text: 'Production draft' }] },
      { kind: 'paragraph', runs: [{ text: 'Winter unit' }] },
    ],
    intent: [{ kind: 'paragraph', runs: [{ text: 'The film follows the crew from rehearsal to the first take.' }] }],
  };
  fixture.productionCalendarEvents = [{
    id: 'camera-test', title: 'Camera tests', startDate: '2026-12-09', endDate: '2026-12-11',
    category: 'preproduction', status: 'planned', color: '#11796d',
  }];
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import project file' }).click();
  await (await chooser).setFiles({
    name: 'layout.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await expect(page.getByRole('textbox', { name: 'Project title' })).toHaveValue(fixture.title);
  await page.getByRole('button', { name: 'Open the export and print studio' }).click();
  const studio = page.getByRole('dialog', { name: 'Export & Print Studio' });
  await expect(studio.getByRole('button', { name: 'Production folder', exact: true })).toHaveAttribute('aria-pressed', 'true');
  for (const section of ['Floor Plan Blueprint', 'Shot List', 'Equipment List', 'Storyboard']) {
    await studio.getByRole('button', { name: `Remove ${section}`, exact: true }).click();
  }
  const order = studio.getByRole('list', { name: 'Sections in print order' });
  await studio.getByRole('button', { name: 'Add Note of intent', exact: true }).dragTo(
    order.getByRole('button', { name: 'Layout for Production Calendar', exact: true }), { targetPosition: { x: 25, y: 25 } },
  );
  await expect(order.getByRole('button', { name: 'Layout for Note of intent', exact: true })).toBeVisible();
  await order.getByRole('button', { name: 'Layout for Production Calendar', exact: true }).dragTo(
    order.getByRole('button', { name: 'Layout for Production cover', exact: true }), { targetPosition: { x: 20, y: 4 } },
  );
  await expect(order.getByRole('listitem').first()).toContainText('Production Calendar');
  await expect(studio.getByRole('img', { name: 'Page 1 of Production Calendar' })).toBeVisible({ timeout: 20_000 });
  const resize = studio.getByRole('button', { name: 'Resize section on page' });
  await resize.scrollIntoViewIfNeeded();
  const corner = (await resize.boundingBox())!;
  await page.mouse.move(corner.x + 10, corner.y + 10);
  await page.mouse.down();
  await page.mouse.move(corner.x - 55, corner.y - 65, { steps: 6 });
  await page.mouse.up();
  expect(Number(await studio.getByRole('slider', { name: 'Section size' }).inputValue())).toBeLessThan(90);
  await studio.getByRole('button', { name: 'Center', exact: true }).click();
  const settings = studio.getByRole('region', { name: 'Section settings' });
  await settings.getByRole('checkbox', { name: 'Timeline' }).check();
  await settings.getByRole('checkbox', { name: 'Month' }).check();
  await settings.getByLabel('Calendar month').fill('2026-12');
  await expect(settings.getByRole('checkbox', { name: 'List' })).toBeChecked();
  await studio.getByRole('combobox', { name: 'Preview page' }).selectOption('3');
  await expect(studio.getByRole('img', { name: 'Page 3 of Production Calendar' })).toBeVisible();

  const imported = await PDFDocument.create();
  imported.addPage([612, 792]).drawText('Budget appendix A', { x: 70, y: 680, size: 25 });
  imported.addPage([792, 612]).drawText('Budget appendix B', { x: 75, y: 500, size: 25 });
  const pdfChooser = page.waitForEvent('filechooser');
  await studio.getByRole('button', { name: 'Import PDFs', exact: true }).click();
  await (await pdfChooser).setFiles({
    name: 'Budget appendix.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await imported.save()),
  });
  const annex = order.getByRole('button', { name: 'Layout for Budget appendix.pdf', exact: true });
  await annex.click();
  await expect(studio.getByRole('img', { name: 'Page 1 of Budget appendix.pdf' })).toBeVisible();
  await studio.getByRole('button', { name: 'Next page' }).click();
  await expect(studio.getByRole('img', { name: 'Page 2 of Budget appendix.pdf' })).toBeVisible();

  await studio.getByText('Folder formatting', { exact: true }).click();
  const folderTitle = studio.getByRole('textbox', { name: 'Folder title' });
  await folderTitle.fill('Director review');
  await folderTitle.press('Enter');
  await studio.getByRole('checkbox', { name: 'Include table of contents' }).check();
  await studio.getByRole('button', { name: 'Preview table of contents' }).click();
  await expect(studio.getByRole('img', { name: 'Page 1 of Director review' })).toBeVisible({ timeout: 20_000 });
  await expect(studio.getByRole('option', { name: '1 · Contents' })).toBeAttached();
  await studio.getByRole('combobox', { name: 'Page orientation' }).selectOption('landscape');
  await expect(studio.getByRole('img', { name: 'Page 1 of Director review' })).toBeVisible();
  await studio.getByRole('combobox', { name: 'Preview page' }).selectOption('8');
  await expect(studio.getByRole('img', { name: 'Page 8 of Director review' })).toBeVisible();
  await studio.getByRole('combobox', { name: 'Page orientation' }).selectOption('portrait');
  const scale = studio.getByRole('spinbutton', { name: 'Page scale (%)' });
  await scale.fill('78');
  // The orientation refresh must not replace the field before the user commits.
  await expect.poll(async () => {
    const bounds = await studio.getByRole('img', { name: 'Page 8 of Director review' }).boundingBox();
    return !!bounds && bounds.height > bounds.width;
  }).toBe(true);
  await expect(scale).toBeFocused();
  await scale.press('Enter');
  await expect(scale).toHaveValue('78');
  await expect(studio.getByRole('img', { name: 'Page 8 of Director review' })).toBeVisible();
  const pending = page.waitForEvent('download');
  await studio.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/production-folder_director-review\.pdf$/);
  const localPdf = testInfo.outputPath('production-folder.pdf');
  await download.saveAs(localPdf);
  const merged = await PDFDocument.load(await readFile(localPdf));
  expect(merged.getTitle()).toBe('Director review');
  expect(merged.getPageCount()).toBe(8);
  expect(merged.getPage(0).getSize()).toEqual({ width: 841.89, height: 595.28 });
  expect(merged.getPage(6).getSize()).toEqual({ width: 612, height: 792 });
  expect(merged.getPage(7).getSize()).toEqual({ width: 612, height: 792 });

  await order.getByRole('button', { name: 'Open Note of intent for single printing' }).click();
  await expect(studio.getByRole('combobox', { name: 'Document', exact: true })).toHaveValue('noteofintent');
  const single = page.waitForEvent('download');
  await studio.getByRole('button', { name: 'Download PDF', exact: true }).click();
  expect((await single).suggestedFilename()).toMatch(/note-of-intent\.pdf$/);
  await studio.getByRole('button', { name: 'Close (Esc or click outside)', exact: true }).click();
  await page.getByRole('button', { name: 'Save project file', exact: true }).click();
  const save = page.getByRole('dialog', { name: 'Save project file format' });
  const packageDownload = page.waitForEvent('download');
  await save.getByRole('button', { name: 'Save', exact: true }).click();
  const packagePath = testInfo.outputPath('production-folder.osd');
  await (await packageDownload).saveAs(packagePath);

  const fresh = await browser.newContext();
  try {
    const restored = await fresh.newPage();
    await restored.goto(new URL(page.url()).origin);
    const file = restored.waitForEvent('filechooser');
    await restored.getByRole('button', { name: 'Import project file', exact: true }).click();
    await (await file).setFiles(packagePath);
    await expect(restored.getByRole('textbox', { name: 'Project title' })).toHaveValue(fixture.title);
    await restored.getByRole('button', { name: 'Open the export and print studio' }).click();
    const restoredStudio = restored.getByRole('dialog', { name: 'Export & Print Studio' });
    await expect(restoredStudio.getByRole('list', { name: 'Sections in print order' }).getByRole('listitem').first()).toContainText('Production Calendar');
    await expect(restoredStudio.getByRole('checkbox', { name: 'Month' })).toBeChecked();
    await restoredStudio.getByText('Folder formatting', { exact: true }).click();
    await expect(restoredStudio.getByRole('textbox', { name: 'Folder title' })).toHaveValue('Director review');
    await expect(restoredStudio.getByRole('checkbox', { name: 'Include table of contents' })).toBeChecked();
    await restoredStudio.getByRole('button', { name: 'Layout for Budget appendix.pdf' }).click();
    await restoredStudio.getByRole('button', { name: 'Next page' }).click();
    await expect(restoredStudio.getByRole('img', { name: 'Page 2 of Budget appendix.pdf' })).toBeVisible();
    await restoredStudio.getByRole('button', { name: 'Format individual pages' }).click();
    await expect(restoredStudio.getByRole('img', { name: 'Page 7 of Director review' })).toBeVisible();
    await restoredStudio.getByRole('button', { name: 'Next page' }).click();
    await expect(restoredStudio.getByRole('spinbutton', { name: 'Page scale (%)' })).toHaveValue('78');
  } finally {
    await fresh.close();
  }
});

test('previews and reloads screenplay, 3D and shot-list sheet settings', async ({ page, browser }, testInfo) => {
  test.setTimeout(90_000);
  const fixture = createProject({ title: 'The classroom' });
  fixture.scriptTitle = 'The classroom screenplay';
  fixture.scriptLines = [
    { id: 'scene-classroom', type: 'scene', lineNumber: 1, text: 'INT. CLASSROOM - DAY' },
    { id: 'character-teacher', type: 'character', lineNumber: 2, text: 'TEACHER' },
    { id: 'dialogue-lesson', type: 'dialogue', lineNumber: 3, text: 'Open your books.' },
  ];
  await page.goto('/');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import project file' }).click();
  await (await chooser).setFiles({
    name: 'sections.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await expect(page.getByRole('textbox', { name: 'Project title' })).toHaveValue(fixture.title);
  await page.getByRole('button', { name: 'Open the export and print studio' }).click();
  const studio = page.getByRole('dialog', { name: 'Export & Print Studio' });
  await studio.getByRole('button', { name: 'Single document', exact: true }).click();
  const selection = studio.getByRole('combobox', { name: 'Document', exact: true });
  await selection.selectOption('floorplan');
  await studio.getByRole('combobox', { name: 'Orientation' }).selectOption('portrait');
  await studio.getByRole('combobox', { name: 'Paper size' }).selectOption('A3');
  await studio.getByRole('combobox', { name: 'Drawing size' }).selectOption('full');
  const blueprintTitle = studio.getByRole('textbox', { name: 'Blueprint title' });
  await blueprintTitle.fill('Classroom plan');
  await blueprintTitle.press('Enter');
  const startPage = studio.getByRole('spinbutton', { name: 'Start at page' });
  await startPage.fill('22');
  await startPage.press('Enter');
  const planExport = page.waitForEvent('download');
  await studio.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const planPath = testInfo.outputPath('full-blueprint.pdf');
  await (await planExport).saveAs(planPath);
  const plan = await PDFDocument.load(await readFile(planPath));
  expect(plan.getPage(0).getSize()).toEqual({ width: 841.89, height: 1190.55 });
  expect(plan.getTitle()).toBe('Classroom plan - The classroom');
  await studio.getByRole('checkbox', { name: '3D view', exact: true }).check();
  await studio.getByRole('slider', { name: 'Print 3D rotation' }).fill('125');
  await studio.getByRole('slider', { name: 'Print 3D elevation' }).fill('55');
  await studio.getByRole('checkbox', { name: 'Simulate lighting', exact: true }).check();
  await studio.getByRole('slider', { name: 'Ambient light' }).fill('0.42');
  await studio.getByRole('button', { name: 'Next page' }).click();
  await expect(studio.getByRole('img', { name: 'Page 2 of Floor Plan Blueprint' })).toBeVisible({ timeout: 20_000 });
  await studio.getByRole('checkbox', { name: '2D blueprint' }).uncheck();
  await expect(studio.getByRole('img', { name: 'Page 1 of Floor Plan Blueprint' })).toBeVisible();
  const floorExport = page.waitForEvent('download');
  await studio.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const floorPath = testInfo.outputPath('3d-only.pdf');
  await (await floorExport).saveAs(floorPath);
  expect((await PDFDocument.load(await readFile(floorPath))).getPageCount()).toBe(1);
  await selection.selectOption('linedscript');
  await studio.getByRole('checkbox', { name: 'Screenplay title page' }).check();
  await studio.getByRole('checkbox', { name: 'Bold characters' }).check();
  await studio.getByRole('checkbox', { name: 'Scene numbers' }).uncheck();
  await studio.getByRole('button', { name: 'Next page' }).click();
  await expect(studio.getByRole('img', { name: 'Page 2 of Lined Script' })).toBeVisible();
  const scriptExport = page.waitForEvent('download');
  await studio.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const scriptPath = testInfo.outputPath('script-options.pdf');
  await (await scriptExport).saveAs(scriptPath);
  expect((await PDFDocument.load(await readFile(scriptPath))).getPageCount()).toBe(2);
  await studio.getByRole('button', { name: 'Edit source', exact: true }).click();
  await expect(studio).toBeHidden();
  await expect(page.getByRole('navigation', { name: 'Production navigator' }).getByRole('button', { name: 'Open Script', exact: true }))
    .toHaveAttribute('aria-current', 'page');

  await page.getByRole('button', { name: 'Open the export and print studio' }).click();
  await selection.selectOption('shotlist');
  await studio.getByRole('checkbox', { name: 'Include storyboard thumbnails', exact: true }).check();
  await studio.getByLabel('Thumbnail size', { exact: true }).selectOption('XL');
  await studio.getByRole('button', { name: 'Close (Esc or click outside)', exact: true }).click();
  await page.getByRole('button', { name: 'Save project file', exact: true }).click();
  const saved = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Save project file format' }).getByRole('button', { name: 'Save', exact: true }).click();
  const path = testInfo.outputPath('section-settings.osd');
  await (await saved).saveAs(path);
  const fresh = await browser.newContext();
  try {
    const restored = await fresh.newPage();
    await restored.goto(new URL(page.url()).origin);
    const file = restored.waitForEvent('filechooser');
    await restored.getByRole('button', { name: 'Import project file' }).click();
    await (await file).setFiles(path);
    await expect(restored.getByRole('textbox', { name: 'Project title' })).toHaveValue(fixture.title);
    await restored.getByRole('button', { name: 'Open the export and print studio' }).click();
    const reloaded = restored.getByRole('dialog', { name: 'Export & Print Studio' });
    await reloaded.getByRole('button', { name: 'Single document', exact: true }).click();
    const document = reloaded.getByRole('combobox', { name: 'Document', exact: true });
    await document.selectOption('shotlist');
    await expect(reloaded.getByRole('checkbox', { name: 'Include storyboard thumbnails', exact: true })).toBeChecked();
    await expect(reloaded.getByLabel('Thumbnail size', { exact: true })).toHaveValue('XL');
    await document.selectOption('linedscript');
    await expect(reloaded.getByRole('checkbox', { name: 'Screenplay title page' })).toBeChecked();
    await expect(reloaded.getByRole('checkbox', { name: 'Bold characters' })).toBeChecked();
    await expect(reloaded.getByRole('checkbox', { name: 'Scene numbers' })).not.toBeChecked();
    await document.selectOption('floorplan');
    await expect(reloaded.getByRole('checkbox', { name: '2D blueprint' })).not.toBeChecked();
    await expect(reloaded.getByRole('checkbox', { name: '3D view', exact: true })).toBeChecked();
    await expect(reloaded.getByRole('combobox', { name: 'Paper size' })).toHaveValue('A3');
    await expect(reloaded.getByRole('slider', { name: 'Print 3D rotation' })).toHaveValue('125');
    await expect(reloaded.getByRole('slider', { name: 'Print 3D elevation' })).toHaveValue('55');
    await expect(reloaded.getByRole('slider', { name: 'Ambient light' })).toHaveValue('0.42');
    await expect(reloaded.getByRole('img', { name: 'Page 1 of Floor Plan Blueprint' })).toBeVisible();
  } finally {
    await fresh.close();
  }
});
