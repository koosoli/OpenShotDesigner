import { expect, test } from '@playwright/test';
import { openFloorPlan } from './workspace';
import { unzipSync, strFromU8 } from 'fflate';
import { readFile } from 'node:fs/promises';
import type { Project } from '../src/types';
import { ACTOR_MARKER_WIDTH_UNITS } from '../src/domain/plan/actorMarker';

test('places the classroom from the drawing toolbar and Shift+Space and reloads its geometry', async ({ page, browser }, testInfo) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await page.getByPlaceholder('Production title (e.g. The Long Walk Home)').fill('Classroom templates');
  await page.getByLabel(/Start with the example scenes/).uncheck();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await openFloorPlan(page);
  await page.getByRole('complementary', { name: 'Drawing tools' }).getByRole('button', { name: 'Templates', exact: true }).click();
  const templates = page.getByRole('region', { name: 'Floor plan templates' });
  await templates.getByRole('button', { name: /Classroom · 24 seats/ }).click();
  await expect(templates).toBeHidden();

  await page.keyboard.press('Shift+Space');
  const search = page.getByRole('dialog', { name: 'Global command center' });
  await search.getByPlaceholder(/Search shots, scenes/).fill('klassenzimmer');
  await expect(search.getByText('Insert Classroom · 24 seats', { exact: true })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(search).toBeHidden();

  await page.getByRole('button', { name: 'Save project file', exact: true }).click();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Save project file format' }).getByRole('button', { name: 'Save', exact: true }).click();
  const path = testInfo.outputPath('classrooms.osd');
  await (await downloaded).saveAs(path);
  const project = JSON.parse(strFromU8(unzipSync(await readFile(path))['project.json'])) as Project;
  const placed = project.setups[0].elements;
  const rooms = project.setups[0].groups?.filter((group) => group.name === 'Classroom · 24 seats');
  expect(rooms).toHaveLength(2);
  expect(placed.filter((element) => element.name.startsWith('Student chair'))).toHaveLength(48);
  const desks = placed.filter((element) => element.type === 'prop' && element.name.startsWith('Student desk'));
  expect(desks).toHaveLength(48);
  expect(desks.every((element) => element.type === 'prop' && element.width >= ACTOR_MARKER_WIDTH_UNITS && element.showLabel === false)).toBe(true);
  expect(new Set(placed.map((element) => element.id)).size).toBe(placed.length);

  const fresh = await browser.newContext();
  try {
    const restored = await fresh.newPage();
    await restored.goto(new URL(page.url()).origin);
    const file = restored.waitForEvent('filechooser');
    await restored.getByRole('button', { name: 'Import project file', exact: true }).click();
    await (await file).setFiles(path);
    await expect(restored.getByRole('textbox', { name: 'Project title' })).toHaveValue(project.title);
    await restored.getByRole('button', { name: 'Save project file', exact: true }).click();
    const savedAgain = restored.waitForEvent('download');
    await restored.getByRole('dialog', { name: 'Save project file format' }).getByRole('button', { name: 'Save', exact: true }).click();
    const second = JSON.parse(strFromU8(unzipSync(await readFile((await (await savedAgain).path())!))['project.json'])) as Project;
    expect(second.setups[0].groups).toEqual(project.setups[0].groups);
    expect(second.setups[0].elements).toEqual(placed);
  } finally {
    await fresh.close();
  }
});
