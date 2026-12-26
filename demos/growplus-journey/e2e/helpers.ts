import { expect, type Page } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import type { View } from '../src/scene/camera';

/** Screenshots go to the tracked folder. Set SHOTS_DIR to send them elsewhere while trying things out. */
export const SHOTS = process.env.SHOTS_DIR ?? 'docs/screenshots';
mkdirSync(SHOTS, { recursive: true });

export type Lang = 'en' | 'vi';
const vi = JSON.parse(readFileSync('src/i18n/vi.json', 'utf8')) as Record<string, string>;
/** The page's own wording in a language, from the English text. */
export const words = (lang: Lang) => (s: string) => (lang === 'vi' ? vi[s] : s);

export type State = {
  released: string[];
  simSec: number;
  speed: number;
  shot: string;
  selected: string | null;
  vehicle: string | null;
  drawerOpen: boolean;
  listOpen: boolean;
  page: string | null;
  webgl: string;
};
type Hooks = { __growplusState: () => State; __growplus: { view: () => View; fitZoom: () => number } };
export const state = (page: Page) => page.evaluate(() => (window as unknown as Hooks).__growplusState());
export const view = (page: Page) => page.evaluate(() => (window as unknown as Hooks).__growplus.view());
export const fitZoom = (page: Page) => page.evaluate(() => (window as unknown as Hooks).__growplus.fitZoom());

export async function open(page: Page, url = '/', { tour = false, lang = 'en' as Lang } = {}) {
  // The first-visit coach is tested on its own; other tests start as a returning viewer.
  await page.addInitScript(
    ([tour, lang]) => {
      if (!tour) localStorage.setItem('growplus-tour-done', '1');
      if (lang === 'vi') localStorage.setItem('growplus-lang', 'vi');
    },
    [tour, lang] as const,
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url);
  await expect(page.getByTestId(tour ? 'walkthrough' : 'simulated-badge')).toBeVisible(); // a first visit opens on the walkthrough
  return errors;
}

export async function pause(page: Page) {
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
}

export async function stepTo(page: Page, eventId: string) {
  await pause(page);
  for (let i = 0; i < 20 && !(await state(page)).released.includes(eventId); i++) await page.getByRole('button', { name: 'Next event' }).click();
}

/** The map from above, where every marker and every stage name shows. The page opens on one site. */
export async function wholeMap(page: Page) {
  await page.getByRole('button', { name: /^Fit all/ }).click();
  await still(page);
}

/** Click the checkpoint's marker when it shows; otherwise use the synchronised checkpoint list, as a viewer would. */
export async function inspect(page: Page, id: string) {
  await page.waitForTimeout(1000); // let any camera move settle so on-screen pins are where they will stay
  const pin = page.locator(`#pin-${id}`);
  if (await pin.isVisible()) return pin.click();
  if (!(await page.locator('#checkpoint-list').isVisible())) await page.locator('#dock-checkpoints').click();
  await page.locator(`#list-${id}`).click();
}

/** The box around the mini-map's outline of what the camera sees; width 0 while it is not drawn. */
export const outline = (page: Page) =>
  page.evaluate(() => {
    const at = (document.getElementById('minimap-view')?.getAttribute('points') ?? '').split(' ').filter(Boolean).map((p) => p.split(',').map(Number));
    if (!at.length) return { x: 0, y: 0, w: 0, h: 0 };
    const [xs, ys] = [at.map((p) => p[0]), at.map((p) => p[1])];
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  });

/** The side panel opens small. Its tabs are in the full panel, which then stays full from one checkpoint to the next. */
export async function details(page: Page) {
  const more = page.locator('#more-details');
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
}

/** Where the scene is clear from side to side: from the dock to the side panel, and from the header down to a sheet or the window's edge. */
export const freeArea = (page: Page) =>
  page.evaluate(() => {
    const box = (id: string) => document.getElementById(id)?.getBoundingClientRect();
    const panel = box('inspector');
    const sheet = !!panel && panel.width > window.innerWidth * 0.6;
    return {
      left: box('icon-dock')?.right ?? 0,
      top: box('app-header')!.bottom,
      right: panel && !sheet ? panel.left : window.innerWidth,
      bottom: panel && sheet ? panel.top : window.innerHeight,
    };
  });

/** Wait until the panels, markers and names have kept their places for five frames. */
export const still = (page: Page) =>
  page.evaluate(async () => {
    const places = () =>
      [...document.querySelectorAll('.hud, #checkpoint-list, .pin, .stage-label, .pin-label, .part-label, .vehicle-label')]
        .map((e) => [e.getBoundingClientRect(), getComputedStyle(e).visibility] as const)
        .map(([r, seen]) => `${r.x.toFixed()} ${r.y.toFixed()} ${seen}`)
        .join();
    for (let last = '', same = 0; same < 5; ) {
      await new Promise(requestAnimationFrame);
      const now = places();
      [same, last] = [now === last ? same + 1 : 0, now];
    }
  });

/** Every visible name in the scene that a floating panel, another name, a marker or the window's edge covers. Empty is what we want. The batch tag may lie on a marker: it rides on the goods. */
export const coveredNames = (page: Page) =>
  page.evaluate(() => {
    const all = (css: string) => [...document.querySelectorAll<HTMLElement>(css)].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    const box = (e: Element) => e.getBoundingClientRect();
    // Every name has at least 3 px of padding round its letters, so a smaller touch hides nothing.
    const cover = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
    const names = all('.stage-label, .pin-label, .part-label, .vehicle-label, .batch-marker');
    const panels = all('#app-header, #icon-dock, #checkpoint-list, .hud');
    const out: string[] = [];
    names.forEach((n, i) => {
      const a = box(n);
      const say = (what: string) => out.push(`${n.textContent!.trim()}: ${what}`);
      if (a.left < 0 || a.right > window.innerWidth) say('past the edge of the window');
      for (const p of panels) if (cover(a, box(p))) say(`under #${p.id || p.dataset.testid}`);
      for (const m of names.slice(i + 1)) if (cover(a, box(m))) say(`on ${m.textContent!.trim()}`);
      if (!n.matches('.batch-marker')) for (const d of all('.pin-dot')) if (d.parentElement !== n.parentElement && cover(a, box(d))) say(`on the marker of ${d.parentElement!.id}`);
    });
    return out;
  });

/** Markers with their centre under a panel or outside the window that still show: the Tab key would stop at something nobody can see. Empty is what we want. */
export const buriedMarkers = (page: Page) =>
  page.evaluate(() => {
    const panels = [...document.querySelectorAll('#app-header, #icon-dock, #checkpoint-list, .hud')].map((e) => e.getBoundingClientRect());
    return [...document.querySelectorAll('.pin')]
      .filter((e) => e.checkVisibility({ visibilityProperty: true }))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
        return x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight || panels.some((p) => x > p.left && x < p.right && y > p.top && y < p.bottom);
      })
      .map((e) => e.id);
  });
