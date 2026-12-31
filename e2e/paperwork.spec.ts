import { expect, test, type Page } from '@playwright/test';
import { openWorkspace, openFloorPlan } from './workspace';

/**
 * Smoke tests for the production paperwork: script reports, the schedule's
 * one-liner / DOOD / time report, scouting, and the shortcut sheet — clicked
 * through in a real browser on a fresh example project.
 */

const createExampleProject = async (page: Page, title: string) => {
  await page.goto('/');
  await page.getByPlaceholder('Production title (e.g. The Long Walk Home)').fill(title);
  await page.getByLabel(/Start with the example scenes/).check();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await openFloorPlan(page);
  await expect(page.locator('input[title="Click to rename project"]')).toHaveValue(title);
};

const openSchedule = async (page: Page) => {
  await openWorkspace(page, 'Schedule');
};

test.describe('production paperwork', () => {
  test.beforeEach(async ({ page }) => {
    await createExampleProject(page, 'Paperwork Smoke');
  });

  test('Shift Space opens workspace pages by name and screenplay alias', async ({ page }) => {
    for (const [query, destination] of [
      ['screenplay', 'Open Script'],
      ['storyboard', 'Open Storyboard'],
      ['call sheets', 'Open Call sheets'],
    ]) {
      await page.keyboard.press('Shift+Space');
      const search = page.getByRole('dialog', { name: 'Global command center' });
      await expect(search).toBeVisible();
      await search.getByRole('textbox').fill(query);
      await expect(search.getByText(destination, { exact: true })).toBeVisible();
      await search.getByRole('textbox').press('Enter');
      await expect(search).toBeHidden();
      await expect(page.getByRole('main', { name: 'Workspace panels' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Production navigator' })
        .getByRole('button', { name: destination, exact: true })).toHaveAttribute('aria-current', 'page');
      await page.getByRole('main', { name: 'Workspace panels' }).click({ position: { x: 5, y: 5 } });
    }
  });

  test('script reports show page counts, breakdown sheets and props', async ({ page }) => {
    await page.locator('#tab-script').click();
    await page.getByRole('button', { name: 'Reports', exact: true }).click();
    await expect(page.getByText('Scene list · page count')).toBeVisible();
    await expect(page.getByLabel('Page length of scene 1')).not.toHaveValue('—');

    await page.getByRole('button', { name: 'Sheets', exact: true }).click();
    await expect(page.getByText('Breakdown sheets', { exact: true })).toBeVisible();
    await expect(page.getByText('Detective grabs suspect from behind')).toBeVisible();

    await page.getByRole('button', { name: 'Props', exact: true }).click();
    await expect(page.getByRole('cell', { name: /Ledger/ })).toBeVisible();
  });

  test('the schedule has the one-liner, the DOOD and the time report', async ({ page }) => {
    await openSchedule(page);

    await page.getByRole('button', { name: 'One-liner', exact: true }).click();
    await expect(page.getByText(/days · .* pages\. Coloured like the board\./)).toBeVisible();

    await page.getByRole('button', { name: 'DOOD', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Day out of days', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Stunts' })).toBeVisible();

    await page.getByRole('button', { name: 'Time report', exact: true }).click();
    await expect(page.getByText('Performers production time report')).toBeVisible();
    await expect(page.getByText(/meal penalty period/)).toBeVisible();
  });

  test('paperwork gets the workspace and can stay alongside the plan', async ({ page }) => {
    // Only shoot-prep workspaces may sit beside the plan; paperwork modules
    // (schedule here) always open as a full page with no layout choice.
    await openSchedule(page);
    const plan = page.getByRole('main', { name: 'Scene Floor Plan', exact: true });
    await expect(plan).toBeHidden();
    await expect(page.getByRole('main', { name: 'Workspace panels' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show beside plan', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'One-liner', exact: true })).toBeVisible();
    await openWorkspace(page, 'Storyboard');
    await expect(plan).toBeHidden();
    await page.getByRole('button', { name: 'Show beside plan', exact: true }).click();
    await expect(plan).toBeVisible();
    await page.locator('#tab-inspector').click();
    await openWorkspace(page, 'Storyboard');
    await expect(plan).toBeVisible();
  });

  test('production overview finds a workspace by the task it supports', async ({ page }) => {
    const overview = page.getByRole('button', { name: 'Find a workspace', exact: true });
    await overview.click();
    const dialog = page.getByRole('dialog', { name: 'Paperwork Smoke' });
    await dialog.getByRole('searchbox').fill('call sheet');
    await dialog.getByRole('button', { name: /^Schedule, call sheets/ }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('main', { name: 'Workspace panels' })).toBeVisible();
    await overview.click();
    await dialog.getByRole('searchbox').fill('nonexistent');
    await expect(dialog.getByRole('status')).toContainText('No matching workspaces');
    await page.keyboard.press('Escape');
    await expect(overview).toBeFocused();
  });

  test('desktop navigator opens individual production tools and schedule views', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const navigator = page.getByRole('navigation', { name: 'Production navigator' });
    await navigator.getByRole('button', { name: 'Open Moodboard', exact: true }).click();
    await expect(navigator.getByRole('button', { name: 'Open Moodboard', exact: true })).toHaveAttribute('aria-current', 'page');
    const callSheets = navigator.getByRole('button', { name: 'Open Call sheets', exact: true });
    await callSheets.click();
    await expect(callSheets).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#right-sidebar').getByRole('button', { name: 'Call sheets', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await navigator.getByRole('button', { name: 'Open Schedule board', exact: true }).click();
    await expect(page.locator('#right-sidebar').getByRole('button', { name: 'Board', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('tabs layout opens workspaces beside the plan instead of as full pages', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const plan = page.getByRole('main', { name: 'Scene Floor Plan', exact: true });
    // Tabs/pages choice lives on shoot-prep workspaces only.
    await openWorkspace(page, 'Storyboard');
    await expect(plan).toBeHidden();
    await page.getByRole('group', { name: 'Open workspaces as' }).getByRole('button', { name: 'Tabs' }).click();
    await expect(plan).toBeVisible();
    await openWorkspace(page, 'Shot list');
    await expect(plan).toBeVisible();
    await page.getByRole('group', { name: 'Open workspaces as' }).getByRole('button', { name: 'Pages' }).click();
    await expect(plan).toBeHidden();
  });

  test('a DOOD cell can be marked by hand and the menu closes on Escape', async ({ page }) => {
    await openSchedule(page);
    await page.getByRole('button', { name: 'DOOD', exact: true }).click();
    const cell = page.getByRole('button', { name: /, (Start-work-finish|Fitting|Off)/ }).first();
    await cell.click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toBeHidden();
  });

  test('locations carry an example scouting report', async ({ page }) => {
    await openWorkspace(page, 'Locations');
    await page.getByText('Riverside Diner', { exact: true }).first().click();
    await expect(page.getByText('Scouting', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Photos \(2\)/)).toBeVisible();
  });

  test('? opens the keyboard shortcut sheet', async ({ page }) => {
    await page.locator('body').click();
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeHidden();
  });
});
