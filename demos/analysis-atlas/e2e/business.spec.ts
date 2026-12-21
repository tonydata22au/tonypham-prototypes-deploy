import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Same hook as atlas.spec.ts: no console.error and no uncaught page error in any test.
const problems = new WeakMap<object, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  problems.set(page, list);
  page.on('console', (m) => { if (m.type() === 'error') list.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => list.push(`pageerror: ${e.message}`));
});
test.afterEach(({ page }) => { expect(problems.get(page)).toEqual([]); });

const SURVEY = 'analyse-a-survey';
const panelOf = (page: Page) => page.locator('[role="dialog"][data-playbook]');
const serious = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations
  .filter((v) => v.impact === 'serious' || v.impact === 'critical')
  .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
const state = (page: Page, id: string) => page.getByTestId(`node-${id}`);

async function openSurvey(page: Page) {
  await page.goto('/');
  await page.getByRole('radio', { name: 'By business problem' }).click();
  await page.locator(`[data-playbook-card="${SURVEY}"]`).click();
  await expect(panelOf(page)).toBeVisible();
}

// Minimap nodes carry their colour as a fill; a faded (dim) node uses color-mix(...).
const minimap = (page: Page) => page.locator('.react-flow__minimap-node').evaluateAll((els) => {
  const faded = els.filter((e) => ((e as SVGElement).style.fill || e.getAttribute('fill') || '').includes('color-mix')).length;
  return { total: els.length, faded, solid: els.length - faded };
});

test('1. the mode switch shows the problem cards and switching back hides them', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('problem-card')).toHaveCount(0);
  await page.getByRole('radio', { name: 'By business problem' }).click();
  await expect(page.getByRole('heading', { name: 'What are you trying to decide?' })).toBeVisible();
  await expect(page.getByTestId('problem-card')).toHaveCount(8);
  await page.getByRole('radio', { name: 'By statistical question' }).click();
  await expect(page.getByTestId('problem-card')).toHaveCount(0);
});

test('2. picking a playbook lights its leaves on the canvas and in the minimap', async ({ page }) => {
  await page.goto('/');
  await expect.poll(async () => (await minimap(page)).total).toBeGreaterThan(0); // minimap has rendered
  expect((await minimap(page)).faded).toBe(0); // no lit set: nothing is faded
  await page.getByRole('radio', { name: 'By business problem' }).click();
  await page.locator(`[data-playbook-card="${SURVEY}"]`).click();
  await expect(panelOf(page)).toBeVisible();
  await expect(state(page, 'm:spearman')).toHaveAttribute('data-state', 'active');
  await expect(state(page, 'm:spearman')).toContainText(/Stage \d/);
  const active = await page.locator('[data-testid^="node-"][data-state="active"]').count();
  expect(active).toBeGreaterThan(3);
  // The minimap must follow `lit`: some nodes fade, and the solid ones are exactly the non-dim canvas nodes.
  await expect.poll(async () => (await minimap(page)).faded).toBeGreaterThan(0);
  const notDim = await page.locator('[data-testid^="node-"]:not([data-state="dim"])').count();
  expect((await minimap(page)).solid).toBe(notDim);
  // The reader must see the minimap: the open panel may not cover it (the minimap is hidden on phones).
  const covered = await page.locator('.react-flow__minimap').evaluate((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0) return false;
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !(top && el.contains(top));
  });
  expect(covered).toBe(false);
});

test('3. a data-check answer changes the recipe and the lit leaves', async ({ page }) => {
  await openSurvey(page);
  const panel = panelOf(page);
  await expect(state(page, 'm:mann-whitney-u-test')).toHaveAttribute('data-state', 'active');
  await expect(panel.locator('[data-method="logistic-regression"]')).toHaveCount(0);
  await expect(panel.getByText('Not final: answer the checks above')).toBeVisible();
  await panel.getByRole('radio', { name: 'Yes or no' }).check();
  await expect(panel.locator('[data-method="logistic-regression"]')).toBeVisible();
  await expect(panel.locator('[data-method="mann-whitney-u-test"]')).toHaveCount(0);
  await expect(state(page, 'm:logistic-regression')).toHaveAttribute('data-state', 'active');
  await expect(state(page, 'm:mann-whitney-u-test')).toHaveCount(0); // removed from the recipe, so no longer drawn
});

test('4. each tab list shows exactly one tabpanel', async ({ page }) => {
  await openSurvey(page);
  const panel = panelOf(page);
  for (const name of ['Plan', 'What you have', 'Check data', 'Trade-offs']) {
    await panel.getByRole('tab', { name, exact: true }).click();
    await expect(panel.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(panel.getByRole('tabpanel')).toHaveCount(1);
  }
  await panel.getByRole('tab', { name: 'Trade-offs' }).click();
  await expect(panel.getByText("Scores are the author's judgement, not measurements.")).toBeVisible();
  await panel.getByRole('tab', { name: 'Plan' }).click();
  await panel.locator('[data-method="spearman"]').click();
  const drawer = page.getByRole('dialog', { name: "Spearman's rank correlation" });
  await expect(drawer).toBeVisible();
  for (const name of ['Result', 'Try it', 'Use it', 'Evidence']) {
    await drawer.getByRole('tab', { name, exact: true }).click();
    await expect(drawer.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(drawer.getByRole('tabpanel')).toHaveCount(1);
  }
});

test('5. slider help text is present on Try it', async ({ page }) => {
  await page.goto('/#/m/spearman/try');
  const drawer = page.getByRole('dialog', { name: "Spearman's rank correlation" });
  await expect(drawer.getByRole('slider').first()).toBeVisible();
  await expect(drawer.getByText('In business terms:').first()).toBeVisible();
  await expect(drawer.getByText('From your data:').first()).toBeVisible();
});

test('6. a sample dataset produces flags', async ({ page }) => {
  await openSurvey(page);
  const panel = panelOf(page);
  await panel.getByRole('tab', { name: 'Check data' }).click();
  await expect(panel.getByText('Rules of thumb. Your file stays in this browser tab.')).toBeVisible();
  await panel.getByRole('button', { name: 'Sample data (made up)' }).click();
  await expect(panel.getByRole('heading', { name: 'Your data at a glance' })).toBeVisible();
  expect(await panel.locator('[data-verdict]').count()).toBeGreaterThan(0);
  // A flag that is not a pass: at least one technique is At risk or Does not fit ("Could not tell" counts as at risk).
  expect(await panel.locator('[data-verdict="at-risk"], [data-verdict="no-fit"]').count()).toBeGreaterThan(0);
});

test('7. Ctrl+K "analyze a survey" opens the playbook', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('analyze a survey');
  await expect(page.getByText('Business problems')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Analyse a survey' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Plan' })).toHaveAttribute('aria-selected', 'true');
});

test('8. deep links open the playbook and the Try it tab', async ({ page }) => {
  await page.goto(`/#/p/${SURVEY}`);
  await expect(page.getByRole('dialog', { name: 'Analyse a survey' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Plan' })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/#/m/mean/try');
  const drawer = page.getByRole('dialog', { name: 'Mean' });
  await expect(drawer.getByRole('tab', { name: 'Try it' })).toHaveAttribute('aria-selected', 'true');
  await expect(drawer.getByRole('slider').first()).toBeVisible();
});

test('8b. a bad deep link opens a sensible state', async ({ page, isMobile }) => {
  await page.goto('/#/p/nope');
  await expect(page.getByTestId('problem-card')).toHaveCount(8); // the start screen, no panel
  if (!isMobile) await expect(page.getByTestId('node-root')).toBeVisible(); // on a phone the business start hides the map
  await expect(panelOf(page)).toHaveCount(0);
  await page.goto('/#/p');
  await page.reload();
  await page.getByRole('radio', { name: 'By business problem' }).waitFor();
  await expect(page.getByTestId('problem-card')).toHaveCount(8);
  await page.goto('/#/m/mean/bogus');
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Mean' }).getByRole('tab', { name: 'Result' })).toHaveAttribute('aria-selected', 'true');
  await page.goto(`/#/p/${SURVEY}/m/nope`);
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Analyse a survey' })).toBeVisible();
});

test('9. axe: no serious issue with a playbook open, or with a method open from it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no open animation to catch mid-way
  await openSurvey(page);
  expect(await serious(page)).toEqual([]);
  await panelOf(page).locator('[data-method="spearman"]').click();
  await expect(page.getByRole('dialog', { name: "Spearman's rank correlation" })).toBeVisible();
  expect(await serious(page)).toEqual([]);
});

test('10. after a file is chosen in Check data, the page makes no network request', async ({ page }) => {
  await openSurvey(page);
  const panel = panelOf(page);
  await panel.getByRole('tab', { name: 'Check data' }).click();
  const rows = ['score,group', ...Array.from({ length: 60 }, (_, i) => `${(i % 5) + 1},${i % 2 ? 'a' : 'b'}`)];
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await panel.getByLabel('Choose a CSV file').setInputFiles({ name: 'mine.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n')) });
  await expect(panel.getByRole('heading', { name: 'Your data at a glance' })).toBeVisible();
  await expect(panel.getByText('Your file: mine.csv')).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Does each technique fit?' })).toBeVisible();
  await expect(panel.locator('[data-verdict]').first()).toBeVisible();
  expect(requests).toEqual([]);
});

test('business start: the cards and the whole map fit on screen, no node is cut off', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'By business problem' }).click();
  await expect(page.getByTestId('problem-card')).toHaveCount(8);
  const pane = page.locator('.atlas-canvas');
  if (isMobile) { await expect(pane).toBeHidden(); return; } // on a phone the cards are the start; a tiny map would only be noise
  const cut = () => page.evaluate(() => {
    const p = document.querySelector('.atlas-canvas')!.getBoundingClientRect();
    return [...document.querySelectorAll('[data-testid^="node-"]')].filter((n) => {
      const b = n.getBoundingClientRect();
      return b.top < p.top - 1 || b.bottom > p.bottom + 1 || b.left < p.left - 1 || b.right > p.right + 1;
    }).length;
  });
  await expect.poll(cut).toBe(0); // the map refits to the space it has
  const lastCard = await page.getByTestId('problem-card').last().boundingBox();
  const mapBox = await pane.boundingBox();
  expect(lastCard!.x + lastCard!.width).toBeLessThanOrEqual(mapBox!.x + 1); // side by side: the cards never sit under the map
});

test('business start: opening map nodes puts the trail under the map, never beside it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the phone start hides the map');
  await page.goto('/');
  await page.getByRole('radio', { name: 'By business problem' }).click();
  const before = await page.locator('.atlas-canvas').boundingBox();
  await page.locator('[data-testid^="node-"]').first().click();
  await page.locator('[data-testid^="node-"]').nth(1).click();
  const trail = await page.locator('.atlas-trail').boundingBox();
  const after = await page.locator('.atlas-canvas').boundingBox();
  expect(after!.width).toBeGreaterThanOrEqual(before!.width - 1); // the map keeps its width
  expect(trail!.y).toBeGreaterThanOrEqual(after!.y + after!.height - 1); // a bottom bar, not a column
});

test('catalog: no filter runs past the screen edge, so the dialog never scrolls sideways', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Catalog' }).click();
  const catalog = page.getByRole('dialog', { name: 'Technique catalog' });
  await expect(catalog).toBeVisible();
  const { scrollW, clientW } = await catalog.evaluate((e) => ({ scrollW: e.scrollWidth, clientW: e.clientWidth }));
  expect(scrollW).toBeLessThanOrEqual(clientW);
});

test('catalog: open from the header, filter, pick a technique, close it, focus returns to Catalog', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Catalog' });
  await button.click();
  const catalog = page.getByRole('dialog', { name: 'Technique catalog' });
  await expect(catalog).toBeVisible();
  const count = catalog.getByText(/^\d+ of \d+ techniques$/);
  const total = await count.innerText();
  // Try each question until one changes the count, so the filter is proven to filter.
  const select = catalog.getByLabel('What you want');
  const options = await select.locator('option').count();
  let changed = false;
  for (let i = 1; i < options && !changed; i++) {
    await select.selectOption({ index: i });
    changed = (await count.innerText()) !== total;
  }
  expect(changed).toBe(true);
  const first = catalog.locator('ul button').first();
  const name = (await first.locator('span').first().innerText()).trim();
  await first.click();
  await expect(catalog).toBeHidden();
  const drawer = page.getByRole('dialog', { name });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(drawer).toBeHidden();
  await expect(button).toBeFocused();
});

test('11. no lit leaf label is clipped, for every playbook (final review I2)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'By business problem' }).click();
  const ids = await page.locator('[data-playbook-card]').evaluateAll((els) => els.map((e) => e.getAttribute('data-playbook-card')!));
  expect(ids.length).toBeGreaterThanOrEqual(8);
  for (const id of ids) {
    await page.locator(`[data-playbook-card="${id}"]`).click();
    await expect(panelOf(page)).toBeVisible();
    await expect(page.locator('[data-testid^="node-m:"][data-state="active"]').first()).toBeVisible();
    const clipped = await page.locator('[data-testid^="node-m:"][data-state="active"]').evaluateAll((els) =>
      els.filter((el) => el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth
        || (el.querySelector('[data-testid="leaf-label"]')?.getBoundingClientRect().bottom ?? 0) > el.getBoundingClientRect().bottom + 0.5).map((el) => el.textContent));
    expect(clipped, `${id}: clipped lit leaves`).toEqual([]);
    await page.keyboard.press('Escape');
  }
});
