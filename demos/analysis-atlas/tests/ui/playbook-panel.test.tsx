// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within, act } from '@testing-library/react';

// The canvas is react-flow: not needed here. It only records the props the page gives it.
const canvas = vi.hoisted(() => ({ props: [] as Array<{ lit?: unknown; drawerOpen?: boolean; onOpen?: (id: string) => void }> }));
vi.mock('@/components/canvas/AtlasCanvas', () => ({
  AtlasCanvas: (p: { lit?: unknown; drawerOpen?: boolean; onOpen?: (id: string) => void }) => { canvas.props.push(p); return <div data-testid="canvas" />; },
}));
import Page from '@/app/page';
import { atlas } from '@/lib/state/atlas-store';

const width = (wide: boolean) => { window.matchMedia = ((q: string) => ({ matches: wide && q.includes('768'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia; };
beforeEach(() => { canvas.props = []; width(false); });
afterEach(() => { cleanup(); act(() => { atlas.setPalette(false); atlas.setMode('question'); atlas.openPlaybook(null); atlas.setMode('question'); }); });

const pickSurvey = () => fireEvent.click(screen.getByRole('button', { name: /Analyse a survey/ }));
const goBusiness = () => fireEvent.click(screen.getByRole('radio', { name: 'By business problem' }));

describe('mode switch and problem cards', () => {
  it('is a two-option radio group with the fixed copy', () => {
    render(<Page />);
    const g = screen.getByRole('radiogroup');
    const opts = within(g).getAllByRole('radio');
    expect(opts.map((o) => o.getAttribute('aria-label') ?? o.textContent)).toEqual(['By statistical question', 'By business problem']);
    expect(screen.getByRole('radio', { name: 'By statistical question' }).getAttribute('aria-checked')).toBe('true');
  });
  it('arrow keys move between the two options', () => {
    render(<Page />);
    fireEvent.keyDown(screen.getByRole('radio', { name: 'By statistical question' }), { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: 'By business problem' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(screen.getByRole('radio', { name: 'By business problem' }), { key: 'ArrowLeft' });
    expect(screen.getByRole('radio', { name: 'By statistical question' }).getAttribute('aria-checked')).toBe('true');
  });
  it('business mode shows the hero and eight cards', () => {
    render(<Page />);
    goBusiness();
    expect(screen.getByRole('heading', { name: 'What are you trying to decide?' })).toBeTruthy();
    expect(screen.getAllByTestId('problem-card')).toHaveLength(8);
  });
});

describe('Esc closes only the topmost layer', () => {
  it('Esc on About closes About and keeps the playbook and its answers', () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    fireEvent.click(screen.getByRole('radio', { name: 'Numbers (money, minutes)' }));
    fireEvent.click(screen.getByRole('button', { name: 'About this demo' }));
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'About Analysis Atlas' }), { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'About Analysis Atlas' })).toBeNull();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect((screen.getByRole('radio', { name: 'Numbers (money, minutes)' }) as HTMLInputElement).checked).toBe(true);
  });
});

describe('Plan tab', () => {
  it('shows the stage names and the gating line, and answering both checks clears it', () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    for (const n of ['Sanity check / prep', 'Core analysis', 'Validate & act']) expect(screen.getByText(n)).toBeTruthy();
    expect(screen.getByText('Not final: answer the checks above')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Numbers (money, minutes)' }));
    fireEvent.click(screen.getByRole('radio', { name: '30 or more' }));
    expect(screen.queryByText('Not final: answer the checks above')).toBeNull();
    expect(screen.getByRole('button', { name: /Welch/ })).toBeTruthy();
    expect(screen.getByText('Write up what you found in plain English')).toBeTruthy();
  });
  it('lists all four tabs', () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Plan', 'What you have', 'Check data', 'Trade-offs']);
  });
  it('shows stage warnings and the empty-stage text', () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    fireEvent.click(screen.getByRole('radio', { name: /1 to 5 or 1 to 10/ }));
    expect(screen.getByText(/Do not average a 5-point scale/)).toBeTruthy();
  });
  it('gives the canvas a stable lit spec and the drawer flag', () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    const last = canvas.props[canvas.props.length - 1];
    expect(last.lit).toBeTruthy();
    expect(last.drawerOpen).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Numbers (money, minutes)' }));
    const a = canvas.props[canvas.props.length - 1].lit;
    act(() => atlas.setPalette(true)); act(() => atlas.setPalette(false));
    expect(canvas.props[canvas.props.length - 1].lit).toBe(a); // same object while playbook and answers are unchanged
  });
  it('Change problem brings the cards back', () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    fireEvent.click(screen.getByRole('button', { name: 'Change problem' }));
    expect(screen.getAllByTestId('problem-card')).toHaveLength(8);
    expect(screen.queryByText('Core analysis')).toBeNull();
  });
});

// Let the method file finish loading, so no import is still running when the test ends.
const loaded = () => waitFor(() => expect(screen.queryByText('Loading…')).toBeNull());

describe('technique panel from a playbook', () => {
  const open = async () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    fireEvent.click(screen.getByRole('radio', { name: 'Numbers (money, minutes)' }));
    const btn = screen.getByRole('button', { name: /Welch/ });
    btn.focus();
    fireEvent.click(btn);
    await screen.findByText('← Analyse a survey · stage 2 of 3');
    await loaded();
    return btn;
  };
  it('opens with the back-link, and Esc returns to the Plan with focus on the button', async () => {
    const btn = await open();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByText('← Analyse a survey · stage 2 of 3')).toBeNull());
    expect(screen.getByText('Core analysis')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Welch/ }));
    expect(btn.isConnected).toBe(true);
  });
  it('Esc closes search first, then the technique, then the playbook', async () => {
    await open();
    act(() => atlas.setPalette(true));
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Search' }), { key: 'Escape' });
    expect(atlas.getState().paletteOpen).toBe(false);
    expect(atlas.getState().drawerMethodId).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(atlas.getState().drawerMethodId).toBeNull());
    expect(atlas.getState().playbookId).toBe('analyse-a-survey');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(atlas.getState().playbookId).toBeNull());
    expect(screen.getAllByTestId('problem-card')).toHaveLength(8);
    expect(document.activeElement).toBe(document.querySelector('[data-playbook-card="analyse-a-survey"]'));
  });
  it('a technique outside the recipe gets no back-link', async () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    act(() => atlas.openMethod('mean'));
    await waitFor(() => expect(screen.getByRole('dialog', { name: /Mean|mean/ })).toBeTruthy());
    await loaded();
    expect(screen.queryByText(/← Analyse a survey/)).toBeNull();
  });
});

describe('empty stage', () => {
  it('says so when remove emptied it', async () => {
    const { PlaybookPanel } = await import('@/components/playbook/PlaybookPanel');
    const { findPlaybook } = await import('@/content/playbooks');
    const { applyAnswers } = await import('@/lib/playbook/recipe');
    const pb = findPlaybook('analyse-a-survey')!;
    const recipe = { ...applyAnswers(pb, {}), stages: { ...applyAnswers(pb, {}).stages, prep: [] } };
    render(<PlaybookPanel playbook={pb} recipe={recipe} answers={{}} onAnswer={() => {}} onOpenMethod={() => {}} onClose={() => {}} tab="plan" onTab={() => {}} />);
    expect(screen.getByText('No technique left in this stage.')).toBeTruthy();
  });
});

describe('canvas beside the playbook panel', () => {
  const mainEl = () => document.querySelector('.atlas-app > main') as HTMLElement;
  it('stays usable on desktop: clicking a lit leaf opens its technique with the back-link, Tab is free', async () => {
    width(true);
    render(<Page />);
    goBusiness(); pickSurvey();
    await waitFor(() => expect(mainEl().hasAttribute('inert')).toBe(false));
    const panel = screen.getByRole('dialog', { name: 'Analyse a survey' });
    const last = within(panel).getAllByRole('radio').at(-1) as HTMLElement; last.focus();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    last.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
    act(() => canvas.props[canvas.props.length - 1].onOpen!('m:chi-square'));
    await screen.findByText('← Analyse a survey · stage 2 of 3');
    await loaded();
  });
  it('is inert on phones and the panel traps Tab', () => {
    width(false);
    render(<Page />);
    goBusiness(); pickSurvey();
    expect(mainEl().hasAttribute('inert')).toBe(true);
    const panel = screen.getByRole('dialog', { name: 'Analyse a survey' });
    const items = [...panel.querySelectorAll<HTMLElement>('a[href],button,input,[tabindex="0"]')].filter((e) => e.tabIndex >= 0);
    items[items.length - 1].focus();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    items[items.length - 1].dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
  });
  it('Esc closes the playbook from the canvas side on desktop', () => {
    width(true);
    render(<Page />);
    goBusiness(); pickSurvey();
    fireEvent.keyDown(screen.getByTestId('canvas'), { key: 'Escape' });
    expect(atlas.getState().playbookId).toBeNull();
  });
});

describe('small fixes', () => {
  it('a muted stage-2 technique opens before the checks are answered, and is not faded', async () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    const btn = screen.getByRole('button', { name: /Chi-square|Chi square|chi/i });
    expect(btn.style.opacity).toBe('');
    expect(btn.textContent).toMatch(/Not final/);
    fireEvent.click(btn);
    await screen.findByText('← Analyse a survey · stage 2 of 3');
    await loaded();
  });
  it('the playbook ignores Esc while search is open (no technique panel above it)', () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    act(() => atlas.setPalette(true));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(atlas.getState().paletteOpen).toBe(false);
    expect(atlas.getState().playbookId).toBe('analyse-a-survey');
  });
  it('after a deep-linked technique closes, focus does not stay on the page body', async () => {
    render(<Page />);
    goBusiness(); pickSurvey();
    (document.activeElement as HTMLElement | null)?.blur();
    act(() => atlas.openMethod('chi-square'));
    await screen.findByText('← Analyse a survey · stage 2 of 3');
    await loaded();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(atlas.getState().drawerMethodId).toBeNull());
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
  });
});
