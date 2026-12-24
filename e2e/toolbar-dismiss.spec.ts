import { expect, test } from '@playwright/test';
import { openFloorPlan } from './workspace';

test('dismisses drawing-tool pickers without activating a placement tool', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/');
  await page.getByPlaceholder('Production title (e.g. The Long Walk Home)').fill('Tool menu checklist');
  await page.getByLabel(/Start with the example scenes/).uncheck();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await openFloorPlan(page);
  const drawing = page.getByRole('complementary', { name: 'Drawing tools' });
  const architecture = drawing.getByRole('button', { name: /Architecture & Fixtures/ });
  const select = drawing.getByRole('button', { name: /Select . Move/ });
  await select.click();
  await architecture.click();
  await expect(architecture).toHaveAttribute('aria-expanded', 'true');
  const search = drawing.getByPlaceholder(/Filter props/);
  await search.fill('desk');
  await search.press('Escape');
  await expect(search).toHaveCount(0);
  await expect(architecture).toBeFocused();
  await expect(select).toHaveAttribute('aria-pressed', 'true');

  await architecture.click();
  await expect(architecture).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#floor-plan-canvas-container').click({ position: { x: 300, y: 440 } });
  await expect(architecture).toHaveAttribute('aria-expanded', 'false');
  await expect(select).toHaveAttribute('aria-pressed', 'true');
});
