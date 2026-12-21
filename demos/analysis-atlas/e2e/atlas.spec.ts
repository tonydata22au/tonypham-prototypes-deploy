import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { PACKS } from '../src/content';
import { buildGraph, canonicalPath } from '../src/lib/tree/graph';
import { TRY_SCENARIOS } from '../src/content/scenarios';

// Review focus: no console.error and no uncaught page error in any test.
const problems = new WeakMap<object, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  problems.set(page, list);
  page.on('console', (m) => { if (m.type() === 'error') list.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => list.push(`pageerror: ${e.message}`));
});
test.afterEach(({ page }) => { expect(problems.get(page)).toEqual([]); });

const graph = buildGraph(PACKS);
const checkout = TRY_SCENARIOS[0].text;
const banner = (page: import('@playwright/test').Page) => page.getByRole('dialog', { name: "Spearman's rank correlation" }).getByRole('status');

async function walkSpearman(page: import('@playwright/test').Page) {
  await page.goto('/');
  for (const id of canonicalPath(graph, 'spearman').slice(1)) await page.getByTestId(`node-${id}`).click();
  const drawer = page.getByRole('dialog', { name: "Spearman's rank correlation" });
  await expect(drawer.getByRole('heading', { level: 2 })).toHaveText("Spearman's rank correlation");
  await drawer.getByRole('tab', { name: 'Try it' }).click();
  const slider = drawer.getByRole('slider').first();
  const before = { banner: await banner(page).innerText(), values: await drawer.locator('dl').first().innerText() };
  await slider.focus();
  await slider.press('End');
  await expect(drawer.locator('dl').first()).not.toHaveText(before.values);
  await expect(banner(page)).not.toHaveText(before.banner);
}

test('walk-spearman: click the canonical path, drawer opens, slider changes numbers and banner', async ({ page }) => { await walkSpearman(page); });

test('reduced-motion: walk-spearman still passes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await walkSpearman(page);
});

test('checkout: Ctrl+K scenario stops at the comparison-group question', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill(checkout);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('node-q06-comparison-group')).toHaveAttribute('data-state', 'active');
  // The pack puts a yes/no answer between this question and each method, so those two answers are the open choices.
  await expect(page.getByTestId('node-q06-comparison-group-yes')).toHaveAttribute('data-state', 'open');
  await expect(page.getByTestId('node-q06-comparison-group-no')).toHaveAttribute('data-state', 'open');
  await expect(page.getByText('If yes: Difference-in-Differences. If you only have before/after for everyone: Interrupted Time Series.')).toBeVisible();
  await page.screenshot({ path: 'test-results/shots/checkout.png' });
});

test('checkout-fit: the question and both answers sit fully inside the canvas, with no clipped text', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill(checkout);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('node-q06-comparison-group-no')).toHaveAttribute('data-state', 'open');
  await page.waitForTimeout(600); // fitView animation is 300ms
  await page.screenshot({ path: `test-results/shots/checkout-fit-${testInfo.project.name}.png` });
  const canvas = (await page.locator('.atlas-canvas').boundingBox())!;
  for (const id of ['q06-comparison-group', 'q06-comparison-group-yes', 'q06-comparison-group-no']) {
    const node = page.getByTestId(`node-${id}`);
    const b = (await node.boundingBox())!;
    expect(b.x, `${id} left`).toBeGreaterThanOrEqual(canvas.x);
    expect(b.y, `${id} top`).toBeGreaterThanOrEqual(canvas.y);
    expect(b.x + b.width, `${id} right`).toBeLessThanOrEqual(canvas.x + canvas.width);
    expect(b.y + b.height, `${id} bottom`).toBeLessThanOrEqual(canvas.y + canvas.height);
    expect(await node.evaluate((el) => el.scrollHeight <= el.clientHeight + 1), `${id} text clipped`).toBe(true);
  }
});

test('deep-link: /#/m/difference-in-differences shows the DiD drawer', async ({ page }) => {
  await page.goto('/#/m/difference-in-differences');
  await expect(page.getByRole('dialog', { name: 'Difference-in-Differences' }).getByRole('heading', { level: 2 })).toBeVisible();
});

test('deep-link with a tab: /#/m/spearman/try opens the sandbox; a bad tab opens Result', async ({ page }) => {
  await page.goto('/#/m/spearman/try');
  const drawer = page.getByRole('dialog', { name: "Spearman's rank correlation" });
  await expect(drawer.getByRole('tab', { name: 'Try it' })).toHaveAttribute('aria-selected', 'true');
  await expect(drawer.getByRole('slider').first()).toBeVisible();
  await page.goto('/#/m/spearman/bogus');
  await page.reload();
  await expect(drawer.getByRole('tab', { name: 'Result' })).toHaveAttribute('aria-selected', 'true');
});

test('phone-esc: Esc closes search first, then the drawer, and focus returns to the opening node', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await page.goto('/');
  const path = canonicalPath(graph, 'spearman').slice(1);
  for (const id of path) await page.getByTestId(`node-${id}`).click();
  const drawer = page.getByRole('dialog', { name: "Spearman's rank correlation" });
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog', { name: 'Search' });
  await expect(search).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(search).toBeHidden();
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(page.getByTestId(`node-${path[path.length - 1]}`)).toBeFocused();
});

test('landing: root, 12 questions, 3 chips, credit', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('node-root')).toBeVisible();
  await expect(page.locator('[data-testid^="node-q"]')).toHaveCount(12);
  await expect(page.locator('[data-testid="try-chip"]')).toHaveCount(3);
  await expect(page.getByRole('contentinfo')).toContainText('Built by Tony Pham');
});

test('landing: a Try chip plays its scenario to the comparison-group question', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('try-chip').first().click();
  await expect(page.getByTestId('node-q06-comparison-group')).toHaveAttribute('data-state', 'active');
  await expect(page.getByText('If yes: Difference-in-Differences. If you only have before/after for everyone: Interrupted Time Series.')).toBeVisible();
});

test('a11y: no serious or critical violations on landing and with the drawer open', async ({ page }) => {
  const serious = async () => (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  await page.goto('/');
  await expect(page.getByTestId('node-root')).toBeVisible();
  expect(await serious()).toEqual([]);
  await page.goto('/#/m/spearman');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await serious()).toEqual([]);
});

test('Esc closes the drawer after a click on the canvas, and the page behind is inert while it is open', async ({ page }) => {
  await page.goto('/');
  for (const id of canonicalPath(graph, 'spearman').slice(1)) await page.getByTestId(`node-${id}`).click();
  const drawer = page.getByRole('dialog', { name: "Spearman's rank correlation" });
  await expect(drawer).toBeVisible();
  await expect(page.locator('main.atlas-main')).toHaveAttribute('inert', '');
  await page.mouse.click(5, 300); // lands on the canvas side, not in the drawer
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(page.locator('main.atlas-main')).not.toHaveAttribute('inert', '');
});

test('the header stays clickable with the drawer open: search opens above the drawer, Esc closes it first', async ({ page }) => {
  await page.goto('/#/m/spearman');
  const drawer = page.getByRole('dialog', { name: "Spearman's rank correlation" });
  await expect(drawer).toBeVisible();
  await expect(page.locator('header.atlas-header')).not.toHaveAttribute('inert', '');
  await page.locator('.atlas-search').click(); // a real click: fails if the drawer covers the header
  const palette = page.getByRole('dialog', { name: 'Search' });
  await expect(palette).toBeVisible();
  await expect(page.getByRole('combobox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
});

test('search: picking a business problem opens its playbook and focus lands in the panel', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('analyze a survey');
  await expect(page.getByText('Business problems')).toBeVisible();
  await page.keyboard.press('Enter');
  const panel = page.locator('[role="dialog"][data-playbook]');
  await expect(panel).toBeVisible();
  await expect.poll(() => panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
});
