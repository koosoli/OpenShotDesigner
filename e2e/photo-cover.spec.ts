import { expect, test } from '@playwright/test';
import { unzipSync, strFromU8 } from 'fflate';
import { readFile } from 'node:fs/promises';
import type { Project } from '../src/types';
import { openWorkspace, openFloorPlan } from './workspace';
import { FULL_PAGE_PHOTO_FRAME } from '../src/domain/productionWriting/photoFrame';
import { createRequire } from 'node:module';

const { PDFDocument } = createRequire(import.meta.url)('pdf-lib/dist/pdf-lib.js') as typeof import('pdf-lib');

test('crops an uploaded cover photo, positions its title and reopens the packaged original', async ({ page, browser }, testInfo) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await page.getByPlaceholder('Production title (e.g. The Long Walk Home)').fill('Rising tides');
  await page.getByLabel(/Start with the example scenes/).uncheck();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await openFloorPlan(page);
  await openWorkspace(page, 'Documents');
  await page.getByText('Photo cover', { exact: true }).click();
  await page.getByRole('button', { name: 'Use template', exact: true }).click();
  const imageBase64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#29475A';
    ctx.fillRect(0, 0, 1200, 800);
    ctx.fillStyle = '#D38E62';
    ctx.fillRect(400, 0, 800, 390);
    ctx.fillStyle = '#7AA4A2';
    ctx.fillRect(0, 410, 1200, 390);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByLabel('Upload cover photo').setInputFiles({
    name: 'harbour-frame.png', mimeType: 'image/png', buffer: Buffer.from(imageBase64, 'base64'),
  });
  const frame = page.getByRole('group', { name: 'Cover photo frame' });
  await expect(frame.getByRole('img', { name: 'harbour-frame.png' })).toBeVisible();
  await page.getByRole('slider', { name: 'Photo zoom' }).fill('1.6');
  const pan = frame.getByRole('button', { name: 'Move photo crop' });
  await pan.scrollIntoViewIfNeeded();
  const cropBefore = (await pan.boundingBox())!;
  await page.mouse.move(cropBefore.x + cropBefore.width * .42, cropBefore.y + cropBefore.height * .25);
  await page.mouse.down();
  await page.mouse.move(cropBefore.x + cropBefore.width * .42, cropBefore.y + cropBefore.height * .25 + 55, { steps: 4 });
  await page.mouse.up();
  const vertical = page.getByRole('slider', { name: 'Vertical crop' });
  const cropY = await vertical.inputValue();
  expect(Number(cropY)).toBeLessThan(.45);
  await page.getByRole('slider', { name: 'Horizontal crop' }).fill('0.37');
  await page.getByRole('textbox', { name: 'Cover title', exact: true }).fill('Tide at dawn');
  const title = frame.getByRole('button', { name: 'Move cover title' });
  await title.scrollIntoViewIfNeeded();
  const before = (await title.boundingBox())!;
  await page.mouse.move(before.x + 12, before.y + 12);
  await page.mouse.down();
  await page.mouse.move(before.x + 115, before.y - 115, { steps: 7 });
  await page.mouse.up();
  await expect.poll(async () => (await title.boundingBox())!.y).toBeLessThan(before.y - 80);
  await title.press('ArrowRight');
  const position = await title.evaluate((element) => [element.style.left, element.style.top]);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const pdfPath = testInfo.outputPath('photo-cover.pdf');
  await (await download).saveAs(pdfPath);
  expect((await readFile(pdfPath)).subarray(0, 4).toString()).toBe('%PDF');

  await page.getByRole('button', { name: 'Save project file' }).click();
  const saved = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Save project file format' }).getByRole('button', { name: 'Save', exact: true }).click();
  const path = testInfo.outputPath('photo-cover.osd');
  await (await saved).saveAs(path);
  const contents = unzipSync(await readFile(path));
  const project = JSON.parse(strFromU8(contents['project.json'])) as Project;
  const photo = project.productionDocuments?.photoCover;
  expect(photo?.crop).toMatchObject({ zoom: 1.6, x: .37 });
  expect(photo?.title.x).toBeGreaterThan(.1);
  expect(photo?.title.y).toBeLessThan(.75);
  expect(contents[`assets/${photo?.image?.assetId}`]).toBeDefined();
  const fresh = await browser.newContext();
  try {
    const restored = await fresh.newPage();
    await restored.goto(new URL(page.url()).origin);
    const chooser = restored.waitForEvent('filechooser');
    await restored.getByRole('button', { name: 'Import project file', exact: true }).click();
    await (await chooser).setFiles(path);
    await expect(restored.getByRole('textbox', { name: 'Project title' })).toHaveValue('Rising tides');
    await openWorkspace(restored, 'Documents');
    const restoredFrame = restored.getByRole('group', { name: 'Cover photo frame' });
    await expect(restoredFrame.getByRole('img', { name: 'harbour-frame.png' })).toBeVisible();
    const restoredTitle = restoredFrame.getByRole('button', { name: 'Move cover title' });
    await expect(restoredTitle).toHaveText('Tide at dawn');
    expect(await restoredTitle.evaluate((element) => [element.style.left, element.style.top])).toEqual(position);
    await restored.getByRole('button', { name: 'Crop photo', exact: true }).click();
    await expect(restored.getByRole('slider', { name: 'Photo zoom' })).toHaveValue('1.6');
    await expect(restored.getByRole('slider', { name: 'Horizontal crop' })).toHaveValue('0.37');
    await expect(restored.getByRole('slider', { name: 'Vertical crop' })).toHaveValue(cropY);

    await restored.getByRole('button', { name: 'Open the export and print studio' }).click();
    const studio = restored.getByRole('dialog', { name: 'Export & Print Studio' });
    for (const section of ['Floor Plan Blueprint', 'Shot List', 'Equipment List', 'Storyboard', 'Production Calendar']) {
      await studio.getByRole('button', { name: `Remove ${section}`, exact: true }).click();
    }
    await studio.getByRole('button', { name: 'Preview whole folder' }).click();
    await expect(studio.getByRole('img', { name: 'Page 1 of Production folder' })).toBeVisible();
    const folderPdf = restored.waitForEvent('download');
    await studio.getByRole('button', { name: 'Download PDF', exact: true }).click();
    await (await folderPdf).saveAs(testInfo.outputPath('photo-cover-folder.pdf'));
  } finally {
    await fresh.close();
  }

  await page.getByRole('button', { name: 'Edit photo frame', exact: true }).click();
  const moveFrame = frame.getByRole('button', { name: 'Move photo frame' });
  const start = (await moveFrame.boundingBox())!;
  await page.mouse.move(start.x + start.width * .4, start.y + start.height * .25);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width * .4 - 28, start.y + start.height * .25 + 25, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => frame.evaluate((element) => element.style.left)).toBe('0%');
  await expect.poll(() => frame.evaluate((element) => parseFloat(element.style.top))).toBeGreaterThan(6);

  const bottomRight = frame.getByRole('button', { name: 'Resize photo frame from bottom right' });
  const corner = (await bottomRight.boundingBox())!;
  await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
  await page.mouse.down();
  await page.mouse.move(corner.x + 55, corner.y + 48, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => frame.evaluate((element) => element.style.width)).toBe('100%');
  await expect.poll(() => frame.evaluate((element) => parseFloat(element.style.height))).toBeGreaterThan(63.7);

  await page.getByRole('button', { name: 'Full page', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Include extra cover text' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect.poll(() => frame.evaluate((element) => [element.style.left, element.style.top, element.style.width, element.style.height]))
    .toEqual(['0%', '0%', '100%', '100%']);
  const fullPdf = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const fullPdfPath = testInfo.outputPath('full-page-photo-cover.pdf');
  await (await fullPdf).saveAs(fullPdfPath);
  expect((await PDFDocument.load(await readFile(fullPdfPath))).getPageCount()).toBe(1);

  await page.getByRole('button', { name: 'Save project file' }).click();
  const fullSave = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Save project file format' }).getByRole('button', { name: 'Save', exact: true }).click();
  const fullPath = testInfo.outputPath('full-page-photo-cover.osd');
  await (await fullSave).saveAs(fullPath);
  const fullProject = JSON.parse(strFromU8(unzipSync(await readFile(fullPath))['project.json'])) as Project;
  expect(fullProject.productionDocuments?.photoCover?.frame).toEqual(FULL_PAGE_PHOTO_FRAME);
  expect(fullProject.productionDocuments?.cover?.some((block) => block.kind === 'subheading')).toBe(true);

  const fullContext = await browser.newContext();
  try {
    const restored = await fullContext.newPage();
    await restored.goto(new URL(page.url()).origin);
    const chooser = restored.waitForEvent('filechooser');
    await restored.getByRole('button', { name: 'Import project file', exact: true }).click();
    await (await chooser).setFiles(fullPath);
    await expect(restored.getByRole('textbox', { name: 'Project title' })).toHaveValue('Rising tides');
    await openWorkspace(restored, 'Documents');
    const restoredFrame = restored.getByRole('group', { name: 'Cover photo frame' });
    await expect(restoredFrame.getByRole('img', { name: 'harbour-frame.png' })).toBeVisible();
    expect(await restoredFrame.evaluate((element) => [element.style.left, element.style.top, element.style.width, element.style.height]))
      .toEqual(['0%', '0%', '100%', '100%']);
    await restored.getByRole('button', { name: 'Edit photo frame', exact: true }).click();
    await restored.getByRole('checkbox', { name: 'Include extra cover text' }).check();
    await restored.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(restored.getByRole('textbox', { name: 'Production cover', exact: true })).toContainText('Production dossier');
    const withText = restored.waitForEvent('download');
    await restored.getByRole('button', { name: 'Download PDF', exact: true }).click();
    const withTextPath = testInfo.outputPath('full-page-photo-with-text.pdf');
    await (await withText).saveAs(withTextPath);
    expect((await PDFDocument.load(await readFile(withTextPath))).getPageCount()).toBe(2);
  } finally {
    await fullContext.close();
  }
});
