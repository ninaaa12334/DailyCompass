import { test, expect } from '@playwright/test';
import { completedSnapshot } from './completed-planner.mjs';

test('ticking off an undated task raises productivity; unticking lowers it; week and month follow', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-25T10:00:00Z') });
  const state = completedSnapshot();
  Object.assign(state.settings, { timeZone: 'UTC', planningStart: '08:00', planningEnd: '20:00' });
  state.tasks = [{ id: 'a', title: 'Maths homework', date: '', deadline: '', completed: false, category: 'Study', priority: 'Medium', duration: 60, spent: 0, notes: '', reminder: 'default', repeat: 'none', repeatUntil: '', locked: false }];
  await page.addInitScript(value => { if (!sessionStorage.getItem('demo.day-compass.planner.v2')) sessionStorage.setItem('demo.day-compass.planner.v2', value); }, JSON.stringify(state));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/dashboard.html?demo=1'); await expect(page.locator('#startup-status')).toContainText('ready');
  const mini = page.locator('#mini-productivity-percent'), tick = () => page.locator('[data-task-id=a]').first().evaluate(el => el.click());
  // Tasks sit in a closed panel, so the checkbox is clicked directly. Completed tasks are hidden by the filter until "all" is chosen.
  await page.locator('#task-filter').evaluate(el => { el.value = 'all'; el.dispatchEvent(new Event('change', { bubbles: true })); });
  await expect(mini).toHaveText('0%');
  await tick(); await expect(mini).toHaveText('8%');
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('demo.day-compass.planner.v2')).tasks[0].completedOn);
  expect(saved).toBe('2026-11-25');
  await page.locator('#productivity-toggle').evaluate(el => el.click());
  await expect(page.locator('#progress-value')).toHaveText('1 h done this day · 1 thing finished');
  await page.locator('[data-productivity-period=week]').click(); await expect(page.locator('#productivity-percent')).toHaveText('1%');
  await page.locator('[data-productivity-period=month]').click(); await expect(page.locator('#productivity-percent')).toHaveText('1%');
  await page.locator('[data-productivity-period=day]').click(); await page.keyboard.press('Escape');
  await page.reload(); await expect(page.locator('#startup-status')).toContainText('ready'); await expect(mini).toHaveText('8%');
  await page.locator('#task-filter').evaluate(el => { el.value = 'all'; el.dispatchEvent(new Event('change', { bubbles: true })); });
  await tick(); await expect(mini).toHaveText('0%');
});
