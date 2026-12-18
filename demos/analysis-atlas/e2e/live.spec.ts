import { test, expect } from '@playwright/test';

const BASE = process.env.BASE_URL;
test.skip(!BASE, 'set BASE_URL to the live link');

test('live: the demo runs inside the Edit-with-AI frame', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE!);
  const frame = page.frameLocator('iframe').first();
  await expect(frame.getByTestId('node-root')).toBeVisible({ timeout: 20_000 });
  await frame.locator('body').press('Control+k');
  await expect(frame.getByRole('dialog')).toBeVisible();
  expect(errors).toEqual([]);
});

test('live: a deep link opens a method', async ({ page }) => {
  await page.goto(`${BASE}#/m/spearman`);
  const frame = page.frameLocator('iframe').first();
  await expect(frame.getByRole('heading', { name: /Spearman/ })).toBeVisible({ timeout: 20_000 });
});

test('live: a playbook deep link shows the Plan tab in the frame', async ({ page }) => {
  await page.goto(`${BASE}#/p/analyse-a-survey`);
  const frame = page.frameLocator('iframe').first();
  await expect(frame.getByRole('dialog', { name: 'Analyse a survey' })).toBeVisible({ timeout: 20_000 });
  await expect(frame.getByRole('tab', { name: 'Plan' })).toHaveAttribute('aria-selected', 'true');
});
