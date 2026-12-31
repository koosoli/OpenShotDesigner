import { expect, test } from '@playwright/test';
import { openFloorPlan } from './workspace';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

test('simulates lighting, retains orbit settings and includes an optional 3D sheet in print/PDF', async ({ page }) => {
  test.slow();
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByPlaceholder('Production title (e.g. The Long Walk Home)').fill('Lighting and 3D print');
  await page.getByLabel(/Start with the example scenes/).check();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await openFloorPlan(page);
  // Live 3D is the Perspective pane type in the multi-view workspace;
  // the old toggle, panel divider and fullscreen button are gone.
  await page.getByLabel('View type for pane 1').selectOption({ label: 'Perspective View' });
  const live = page.getByRole('region', { name: 'Live 3D view' });
  await expect(live).toBeVisible();
  await live.getByLabel('Simulate lighting', { exact: true }).check();
  const scene = live.getByRole('img', { name: '3D scene preview', exact: true });
  await expect(scene).toBeVisible();
  const before = await scene.evaluate(element => (element as HTMLCanvasElement).toDataURL());
  await live.getByRole('slider', { name: 'Ambient light', exact: true }).fill('0.65');
  await expect.poll(() => scene.evaluate(element => (element as HTMLCanvasElement).toDataURL())).not.toBe(before);
  const box = (await scene.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 20, { steps: 8 });
  await page.mouse.up();
  // The Rotate slider sits in the hidden legacy toolbar; read it directly.
  const rotation = await live.locator('input[type="range"]').first().inputValue();
  await page.getByRole('button', { name: 'Open the export and print studio' }).click();
  const studio = page.getByRole('dialog', { name: 'Export & Print Studio' });
  await studio.getByRole('button', { name: 'Single document', exact: true }).click();
  await studio.getByRole('combobox', { name: 'Document', exact: true }).selectOption('floorplan');
  await studio.getByRole('checkbox', { name: '3D view', exact: true }).check();
  const image = studio.locator('#print-scene3d-image');
  await expect(image).toBeAttached();
  await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBe(1600);
  await expect(studio.getByRole('slider', { name: 'Print 3D rotation', exact: true })).toHaveValue(rotation);
  await expect(image).toHaveAttribute('data-caption', /Approximate direct lighting/);
  await studio.getByRole('button', { name: 'Next page', exact: true }).click();
  await expect(studio.getByRole('img', { name: 'Page 2 of Floor Plan Blueprint' })).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await studio.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const download = await downloadPromise;
  expect(await download.failure()).toBeNull();
  await download.saveAs(test.info().outputPath('floorplan-3d.pdf'));
  const bytes = await readFile((await download.path())!);
  const { PDFDocument } = createRequire(import.meta.url)('pdf-lib/dist/pdf-lib.js') as typeof import('pdf-lib');
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  await studio.getByRole('checkbox', { name: '3D view', exact: true }).uncheck();
  await expect(image).toHaveCount(0);
  await expect(studio.getByRole('img', { name: 'Page 1 of Floor Plan Blueprint' })).toBeVisible();
});
