import { expect, test } from '@playwright/test';
import { openWorkspace, openFloorPlan } from './workspace';

test('location map supplies the OpenStreetMap tile referrer and reports failed tiles', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (route) => route.fulfill({ status: 403 }));
  await page.goto('/');
  await page.getByPlaceholder('Production title (e.g. The Long Walk Home)').fill('Map tile policy');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await openFloorPlan(page);
  await openWorkspace(page, 'Locations');
  const tile = page.waitForRequest((request) => request.url().startsWith('https://tile.openstreetmap.org/'));
  await page.getByRole('button', { name: 'Add location', exact: true }).click();
  await page.getByText('New location', { exact: true }).click();
  const map = page.getByRole('application', { name: /OpenStreetMap picker/ }).first();
  await map.scrollIntoViewIfNeeded();
  expect(await (await tile).headerValue('referer')).toBe(new URL('/', page.url()).href);
  await expect(map.getByRole('status')).toContainText('OpenStreetMap tiles could not load');
});
