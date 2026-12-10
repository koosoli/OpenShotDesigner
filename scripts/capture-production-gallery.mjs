/**
 * Capture the release gallery from an isolated Playwright context. The app
 * creates the built-in example scenes, and the cover uses a render from that
 * same sample scene. This script never imports a production from disk.
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const argument = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? fallback : process.argv[index + 1] ?? fallback;
};
const url = argument('url', 'http://127.0.0.1:3000/');
const output = argument('out', 'docs/screenshots');
await mkdir(output, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const context = await browser.newContext({
    viewport: { width: 1500, height: 960 },
    deviceScaleFactor: 1.25,
    locale: 'en-GB',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const click = (name, scope = page) => scope.getByRole('button', { name, exact: true }).click();
  const navigator = page.getByRole('navigation', { name: 'Production navigator' });
  const open = (name) => click(`Open ${name}`, navigator);
  const shot = async (slug) => {
    await page.evaluate('document.fonts.ready.then(() => undefined)');
    await page.mouse.move(8, 8);
    await page.screenshot({ path: join(output, `${slug}.png`), animations: 'disabled' });
    console.log(`Captured ${slug}.png`);
  };
  const studio = page.getByRole('dialog', { name: 'Export & Print Studio' });

  await page.goto(url);
  await page.getByPlaceholder('Production title (e.g. The Long Walk Home)').fill('The Long Walk Home');
  await page.getByLabel(/Start with the example scenes/).check();
  await click('Create');
  await page.getByRole('textbox', { name: 'Project title', exact: true }).waitFor();

  await open('Shot list');
  await click('Show beside plan');
  await page.getByRole('button', { name: 'Viewfinder', exact: true }).waitFor();
  await shot('floor-plan');

  await open('Gear');
  await page.getByRole('rowgroup', { name: /Camera/ }).first().waitFor();
  await shot('equipment');

  await open('Timeline');
  await page.getByRole('button', { name: /start .*wrap/ }).first().scrollIntoViewIfNeeded();
  await shot('production-timeline');

  await open('Floor plan');
  await click('Viewfinder');
  const finder = page.getByRole('dialog', { name: /Director's Optical Viewfinder/ });
  const canvas = finder.getByRole('img', { name: '3D camera view' });
  await canvas.waitFor();
  await finder.getByRole('checkbox', { name: 'Simulate lighting', exact: true }).check();
  await finder.getByRole('slider', { name: 'Ambient light', exact: true }).fill('0.64');
  await click('24mm', finder);
  const still = await canvas.evaluate((element) => element.toDataURL('image/png').split(',')[1]);
  await shot('viewfinder-lighting');
  await click('Close the viewfinder', finder);

  await open('Documents');
  await page.getByText('Photo cover', { exact: true }).click();
  await click('Use template');
  await page.getByLabel('Upload cover photo').setInputFiles({
    name: 'example-scene-still.png', mimeType: 'image/png', buffer: Buffer.from(still, 'base64'),
  });
  const frame = page.getByRole('group', { name: 'Cover photo frame' });
  await frame.getByRole('img', { name: 'example-scene-still.png' }).waitFor();
  const title = frame.getByRole('button', { name: 'Move cover title' });
  for (let step = 0; step < 6; step += 1) await title.press('Shift+ArrowUp');
  await click('Edit photo frame');
  await click('Full page');
  await frame.getByRole('button', { name: 'Resize photo frame from bottom right' }).waitFor();
  await shot('photo-cover');
  await click('Done');

  await click('Open the export and print studio');
  await click('Add dossier essentials', studio);
  await click('Add Call Sheets', studio);
  const days = studio.getByRole('group', { name: /Call sheet days/i });
  await days.waitFor();
  await studio.getByText('Folder formatting', { exact: true }).click();
  await studio.getByRole('checkbox', { name: 'Include table of contents' }).check();
  await click('Preview table of contents', studio);
  await studio.getByRole('img', { name: 'Page 2 of Production folder' }).waitFor();
  await studio.getByText('Arrange pages', { exact: true }).click();
  await studio.getByRole('list', { name: 'Pages in print order' }).waitFor();
  await studio.getByRole('region', { name: 'Available sections' }).evaluate((element) => { element.scrollTop = 0; });
  await shot('export');

  await click('Single document', studio);
  await studio.getByRole('combobox', { name: 'Document', exact: true }).selectOption('floorplan');
  await studio.getByRole('checkbox', { name: '3D view', exact: true }).check();
  await click('Next page', studio);
  await studio.getByRole('img', { name: 'Page 2 of Floor Plan Blueprint' }).scrollIntoViewIfNeeded();
  await shot('print-3d-view');
} finally {
  await browser.close();
}
