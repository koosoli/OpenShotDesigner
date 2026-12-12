import { expect, test } from '@playwright/test';
import { openWorkspace } from './workspace';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.locator('#project-dashboard').getByText('Continue', { exact: true }).click();
});

test('technical shortcuts open the right section in full and docked layouts', async ({ page }) => {
  await openWorkspace(page, 'Power');
  await page.getByRole('button', { name: 'Go to Circuits' }).click();
  await expect(page.getByLabel('New circuit name')).toBeInViewport();
  await page.getByRole('button', { name: 'Tabs', exact: true }).click();
  await openWorkspace(page, 'Rigging');
  await page.getByLabel('Jump to Rigging section').selectOption({ label: 'Truss Elements' });
  await expect(page.locator('summary').filter({ hasText: 'Truss Elements' })).toBeFocused();
  await openWorkspace(page, 'Logistics');
  await page.getByLabel('Jump to Logistics section').selectOption({ label: 'Containers' });
  await expect(page.locator('summary').filter({ hasText: 'Containers' })).toBeFocused();
  await expect(page.locator('.technical-workspace')).toHaveJSProperty('scrollLeft', 0);
});

test('locate a scout record and keep it open while editing the matching name', async ({ page }) => {
  await openWorkspace(page, 'Locations');
  await page.getByLabel('Search locations').fill('Riverside');
  await expect(page.locator('.location-summary')).toHaveCount(1);
  await page.locator('.location-summary').click();
  await page.getByLabel('Name for Riverside Diner', { exact: true }).fill('Night exterior');
  await expect(page.getByLabel('Name for Night exterior', { exact: true })).toBeVisible();
  await page.getByLabel('Search locations').clear();
  await expect(page.locator('.location-summary')).toHaveCount(3);
});

test('navigate the cue timeline and return from the binder to a logged take', async ({ page }) => {
  await openWorkspace(page, 'Run of show');
  await page.getByRole('group', { name: 'Cue timeline' }).getByRole('button').first().click();
  await expect(page.getByLabel('Label for cue 1')).toBeFocused();
  await page.getByLabel('Jump to cue').selectOption({ index: 3 });
  await expect(page.getByLabel('Label for cue 3')).toBeFocused();
  await openWorkspace(page, 'Continuity');
  await page.getByRole('button', { name: 'Take', exact: true }).first().click();
  await page.getByRole('tab', { name: 'Binder' }).click();
  await page.getByLabel('Jump to take').selectOption({ index: 1 });
  await expect(page.locator('.take-row button').first()).toBeFocused();
});

test('writing focus keeps the editor and draft intact', async ({ page }) => {
  await openWorkspace(page, 'Documents');
  await page.getByRole('button', { name: 'Synopsis', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Synopsis', exact: true });
  await editor.fill('A night shoot at the diner.');
  const focus = page.getByRole('button', { name: 'Focus writing' });
  await focus.click();
  await expect(page.getByRole('group', { name: 'Text formatting' })).toBeHidden();
  await expect(editor).toContainText('A night shoot');
  await focus.click();
  await expect(page.getByRole('group', { name: 'Text formatting' })).toBeVisible();
  await expect(editor).toContainText('A night shoot');
});
