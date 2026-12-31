import type { Page } from '@playwright/test';

/** Where the navigator names a destination differently from the phone menu. */
const navigatorNames: Record<string, string> = { Schedule: 'Schedule board' };

/**
 * Open a workspace the way a person would at this screen size: from the left
 * navigator, or from the panel's Workspaces menu where there is no room for it.
 */
export const openWorkspace = async (page: Page, name: string) => {
  const link = page
    .getByRole('navigation', { name: 'Production navigator' })
    .getByRole('button', { name: `Open ${navigatorNames[name] ?? name}`, exact: true });
  if (await link.count()) {
    await link.click();
    return;
  }
  await page.getByRole('button', { name: /^Production modules/ }).click();
  await page.getByRole('button', { name, exact: true }).click();
};

/** A new or reopened project lands on the Overview; this goes to the plan. */
export const openFloorPlan = async (page: Page) => {
  const link = page
    .getByRole('navigation', { name: 'Production navigator' })
    .getByRole('button', { name: 'Open Floor plan', exact: true });
  // Without the rail, the plan's companion is the Inspector tab on the strip.
  await link.or(page.locator('#tab-inspector')).click();
};

/** The top bar's More menu: files, templates, theme and settings. */
export const openMoreMenu = (page: Page) =>
  page.getByRole('button', { name: 'More controls', exact: true }).click();

/** Opens the project file picker; await `page.waitForEvent('filechooser')` around it. */
export const chooseProjectFile = async (page: Page) => {
  await openMoreMenu(page);
  await page.getByRole('button', { name: 'Open project file', exact: true }).click();
};

/**
 * Reload lands on the project library (sign-in flow: pick a project first,
 * then credentials if that project has permissions). Continue reopens the
 * active project so a persistence test can keep driving the workspace.
 */
export const reloadAndReopen = async (page: Page) => {
  await page.reload();
  await page.locator('#project-dashboard').getByText('Continue', { exact: true }).click();
};
