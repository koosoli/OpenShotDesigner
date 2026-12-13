import { expect, test } from '@playwright/test';
import { createProject } from '../src/utils/projectLibrary';
import { addTask, createTaskBoard } from '../src/domain/tasks';
import { createId } from '../src/domain/ids';
import { openWorkspace } from './workspace';

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`long task columns keep the add field reachable at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const project = createProject({ title: 'Production checklist' });
    const board = createTaskBoard(createId('board'), 'Prep');
    project.taskBoards = [board];
    project.tasks = [];
    for (let i = 1; i <= 50; i++) {
      project.tasks = addTask(project.tasks, board, {
        columnId: board.columns[0].id, title: `Setup ${i}`,
      }, new Date().toISOString()).tasks;
    }
    await page.goto('/');
    const picker = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import project file' }).click();
    await (await picker).setFiles({
      name: 'tasks.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)),
    });
    await expect(page.getByRole('heading', { name: project.title, level: 1 })).toBeAttached();
    await openWorkspace(page, 'Tasks');
    const column = page.locator('.task-lane').first();
    const input = column.getByPlaceholder('Add a task…');
    await expect(column.locator('article')).toHaveCount(50);
    await expect(input).toBeInViewport({ ratio: 0.95 });
    const last = column.getByRole('button', { name: 'Setup 50', exact: true });
    await expect(last).not.toBeInViewport();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    await expect(input).toBeInViewport({ ratio: 0.95 });
    await input.fill('Final checks');
    await column.getByRole('button', { name: 'Add task' }).click();
    await expect(column.locator('article')).toHaveCount(51);
    await column.getByRole('button', { name: 'Final checks', exact: true }).click();
    await page.getByPlaceholder('Task title').fill('Final checks complete');
    await expect(column.getByRole('button', { name: 'Final checks complete' })).toHaveCount(1);
  });
}
