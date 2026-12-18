// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';
import { PACKS } from '@/content';
import { buildGraph } from '@/lib/tree/graph';
import { createAtlasStore, useAtlas } from '@/lib/state/atlas-store';
import { CommandPalette, CheckoutVerdict, CHECKOUT_VERDICT } from '@/components/palette/CommandPalette';
import { MethodDrawer } from '@/components/drawer/MethodDrawer';

const setup = () => {
  const store = createAtlasStore(buildGraph(PACKS), { stepMs: 0, hash: false });
  return { store, ...render(<CommandPalette store={store} />) };
};
const CHECKOUT = "I changed my app's checkout button and want to know if sales actually went up without an A/B test";
afterEach(cleanup);

describe('CommandPalette', () => {
  it('shows technique names, not raw ids, in rows and breadcrumbs', () => {
    const { store } = setup();
    act(() => store.setPalette(true));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'compare two groups average' } });
    const text = screen.getAllByRole('option').map((o) => o.textContent ?? '').join(' | ');
    expect(text).not.toMatch(/[a-z]+-[a-z]+-[a-z]+/); // no slug-looking ids
    expect(text).toMatch(/[A-Z]/);
  });
  it('opens on Ctrl+K', () => {
    setup();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
  it('plays the checkout scenario and stops at the comparison-group question', async () => {
    const { store } = setup();
    act(() => store.setPalette(true));
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: CHECKOUT } });
    expect(screen.getAllByRole('option')[0].textContent).toContain('→');
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(store.getState().openPath.at(-1)).toBe('q06-comparison-group'));
    expect(store.getState().paletteOpen).toBe(false);
    expect(store.getState().drawerMethodId).toBeNull();
  });
  it('shows a Business problems group with a badge and count, and opens a playbook from the keyboard', async () => {
    const { store } = setup();
    act(() => store.setPalette(true));
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'analyze a survey' } });
    expect(screen.getByText('Business problems')).toBeTruthy();
    // A listbox may hold only options (or real groups): the heading is not a group item.
    expect(screen.getByRole('listbox').querySelectorAll('[role="group"]')).toHaveLength(0);
    for (const li of screen.getByRole('listbox').children) expect(['option', 'presentation']).toContain(li.getAttribute('role'));
    const first = screen.getAllByRole('option')[0];
    expect(first.textContent).toContain('Analyse a survey');
    expect(first.textContent).toContain('Playbook');
    expect(first.textContent).toMatch(/\d+ techniques/);
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(store.getState().playbookId).toBe('analyse-a-survey'));
    expect(store.getState().mode).toBe('business');
    expect(store.getState().paletteOpen).toBe(false);
  });
  it('lists the group below the techniques for a long technique query', () => {
    const { store } = setup();
    act(() => store.setPalette(true));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: CHECKOUT } });
    const opts = screen.getAllByRole('option');
    expect(opts[0].textContent).toContain('→');
    expect(opts.findIndex((o) => o.textContent?.includes('Playbook'))).toBeGreaterThan(0);
  });
  it('tells the user that typing their own words is still being tuned', () => {
    const { store } = setup();
    act(() => store.setPalette(true));
    const note = screen.getByText(/still being tuned/);
    expect(screen.getByRole('combobox').getAttribute('aria-describedby')).toBe(note.id);
  });
  it('shows the no-match text and the 12 questions', () => {
    const { store } = setup();
    act(() => store.setPalette(true));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzqx' } });
    expect(screen.getByText('No match yet: describe what you want to find out')).toBeTruthy();
    expect(document.querySelectorAll('[data-question]')).toHaveLength(12);
  });
  it('Esc closes the palette first, then the drawer, and focus returns to the opener', async () => {
    const store = createAtlasStore(buildGraph(PACKS), { stepMs: 0, hash: false });
    const Harness = () => {
      const s = useAtlas(store);
      return (
        <>
          <button data-testid="opener" onClick={() => s.openMethod('spearman')}>node</button>
          {s.drawerMethodId && <MethodDrawer methodId={s.drawerMethodId} onClose={s.closeDrawer} />}
          <CommandPalette store={store} />
        </>
      );
    };
    render(<Harness />);
    const opener = screen.getByTestId('opener');
    opener.focus();
    fireEvent.click(opener);
    await screen.findAllByRole('dialog');
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getAllByRole('dialog')).toHaveLength(2);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(store.getState().paletteOpen).toBe(false);
    expect(store.getState().drawerMethodId).toBe('spearman');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(store.getState().drawerMethodId).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});

describe('CheckoutVerdict', () => {
  it('shows the fixed verdict only at q06-comparison-group', () => {
    const { rerender } = render(<CheckoutVerdict path={['root', 'q06']} />);
    expect(screen.queryByText(CHECKOUT_VERDICT)).toBeNull();
    rerender(<CheckoutVerdict path={['root', 'q06', 'q06-comparison-group']} />);
    expect(screen.getByText('If yes: Difference-in-Differences. If you only have before/after for everyone: Interrupted Time Series.')).toBeTruthy();
  });
});

describe('CommandPalette accessibility', () => {
  it('points aria-activedescendant at the active result, reflects expanded, and traps Tab', () => {
    const store = createAtlasStore(buildGraph(PACKS), { stepMs: 0, hash: false });
    render(<CommandPalette store={store} />);
    act(() => store.setPalette(true));
    const input = screen.getByRole('combobox');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fireEvent.change(input, { target: { value: 'compare two groups average' } });
    expect(input.getAttribute('aria-expanded')).toBe('true');
    const opts = screen.getAllByRole('option');
    expect(input.getAttribute('aria-activedescendant')).toBe(opts[0].id);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-activedescendant')).toBe(opts[1].id);
    input.focus();
    expect(fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })).toBe(false); // only one control: Tab is held inside the dialog
    expect(document.activeElement).toBe(input);
  });
});

describe('round-3 focus fixes', () => {
  it('Esc closes the palette even when focus has left its input, and leaves the drawer open', async () => {
    const store = createAtlasStore(buildGraph(PACKS), { stepMs: 0, hash: false });
    const Harness = () => {
      const s = useAtlas(store);
      return (<>{s.drawerMethodId && <MethodDrawer methodId={s.drawerMethodId} onClose={s.closeDrawer} />}<CommandPalette store={store} /></>);
    };
    render(<Harness />);
    act(() => store.openMethod('spearman'));
    await screen.findAllByRole('dialog');
    act(() => store.setPalette(true));
    expect(screen.getAllByRole('dialog')).toHaveLength(2);
    const drawer = screen.getByRole('dialog', { name: /Spearman/ });
    drawer.focus(); // focus is outside the palette
    fireEvent.keyDown(drawer, { key: 'Escape' });
    expect(store.getState().paletteOpen).toBe(false);
    expect(store.getState().drawerMethodId).toBe('spearman');
  });
  it('the drawer is not aria-modal, since the header stays reachable', async () => {
    render(<MethodDrawer methodId="spearman" />);
    expect((await screen.findByRole('dialog')).hasAttribute('aria-modal')).toBe(false);
  });
  it('empty state: aria-controls is absent; with results it names an element that exists', () => {
    const store = createAtlasStore(buildGraph(PACKS), { stepMs: 0, hash: false });
    render(<CommandPalette store={store} />);
    act(() => store.setPalette(true));
    const input = screen.getByRole('combobox');
    expect(input.hasAttribute('aria-controls')).toBe(false);
    fireEvent.change(input, { target: { value: 'compare two groups average' } });
    expect(document.getElementById(input.getAttribute('aria-controls')!)).toBeTruthy();
  });
});
