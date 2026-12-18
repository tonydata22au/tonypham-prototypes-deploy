// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { PACKS } from '@/content';
import checklist from '@/content/checklist.json';
import { COLUMN_LABEL } from '@/content/types';
import { filterCatalog } from '@/lib/catalog';
import { accepts } from '@/lib/precheck/verdict';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';

const ALL = PACKS.flatMap((p) => p.methods);
afterEach(cleanup);

describe('filterCatalog', () => {
  it('no filter keeps all 300', () => expect(filterCatalog(ALL, {})).toHaveLength(300));
  it('a question keeps exactly its stubs', () => {
    const q02 = ALL.filter((m) => m.question === 'q02');
    expect(filterCatalog(ALL, { question: 'q02' }).map((m) => m.id)).toEqual(q02.map((m) => m.id));
  });
  it('outcome and rows drop techniques that need more rows or another outcome', () => {
    const out = filterCatalog(ALL, { outcome: 'yes-no', rows: 20 });
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((m) => (m.tags!.outcome.length === 0 || m.tags!.outcome.some((t) => accepts(t, 'yes-no'))) && m.tags!.minRows <= 20)).toBe(true);
    expect(ALL.some((m) => m.tags!.outcome.some((t) => accepts(t, 'yes-no')) && m.tags!.minRows > 20)).toBe(true);
  });
});

describe('techniques with no answer column', () => {
  it('stay visible under any answer-column filter', () => {
    const none = ALL.filter((m) => m.tags!.outcome.length === 0);
    expect(none.length).toBeGreaterThan(0);
    for (const outcome of ['count', 'yes-no'] as const) {
      const ids = new Set(filterCatalog(ALL, { outcome }).map((m) => m.id));
      expect(none.every((m) => ids.has(m.id))).toBe(true);
    }
  });
  it('keeps chi-square under "A count"', () => {
    expect(filterCatalog(ALL, { outcome: 'count' }).some((m) => m.id === 'chi-square')).toBe(true);
  });
});

describe('filterCatalog outcome uses the same compatible-type rule as the Check tab', () => {
  it('a count column also fits techniques that need a number', () => {
    const exact = ALL.filter((m) => m.tags!.outcome.includes('count')).length;
    const out = filterCatalog(ALL, { outcome: 'count' });
    expect(out.length).toBeGreaterThan(exact);
    expect(out.some((m) => !m.tags!.outcome.includes('count') && m.tags!.outcome.includes('number'))).toBe(true);
  });
});

describe('CatalogDialog', () => {
  const setup = () => {
    const onPick = vi.fn(), onClose = vi.fn();
    render(<CatalogDialog onPick={onPick} onClose={onClose} />);
    return { onPick, onClose, dialog: screen.getByRole('dialog', { name: 'Technique catalog' }) };
  };
  const rowCount = (d: HTMLElement) => within(d).getAllByRole('listitem').length;

  it('lists all 300 and shows a plain label for the data each needs', () => {
    const { dialog } = setup();
    expect(rowCount(dialog)).toBe(300);
    expect(dialog.textContent).not.toMatch(/yes-no|one-column|ordered-scale|time-to-event/);
  });

  it('filters by question, by outcome and by rows', () => {
    const { dialog } = setup();
    fireEvent.change(within(dialog).getByLabelText('What you want'), { target: { value: 'q02' } });
    expect(rowCount(dialog)).toBe(ALL.filter((m) => m.question === 'q02').length);
    fireEvent.change(within(dialog).getByLabelText('What you want'), { target: { value: '' } });
    fireEvent.change(within(dialog).getByLabelText('Your answer column'), { target: { value: 'yes-no' } });
    fireEvent.change(within(dialog).getByLabelText('How many rows you have'), { target: { value: '20' } });
    expect(rowCount(dialog)).toBe(filterCatalog(ALL, { outcome: 'yes-no', rows: 20 }).length);
    expect(within(dialog).getByRole('option', { name: COLUMN_LABEL['yes-no'] })).toBeTruthy();
  });

  it('says so when nothing matches', () => {
    expect(ALL.every((m) => m.tags!.minRows > 0)).toBe(true);
    const { dialog } = setup();
    fireEvent.change(within(dialog).getByLabelText('How many rows you have'), { target: { value: '0' } });
    expect(within(dialog).queryAllByRole('listitem')).toHaveLength(0);
    expect(dialog.textContent).toContain('No technique fits all three. Clear one filter.');
  });

  it('ignores a negative row count', () => {
    const { dialog } = setup();
    fireEvent.change(within(dialog).getByLabelText('How many rows you have'), { target: { value: '-5' } });
    expect(rowCount(dialog)).toBe(300);
  });

  it('keeps the q02 count in step with the checklist', () => {
    expect(ALL.filter((m) => m.question === 'q02')).toHaveLength((checklist as { methods: { question: string }[] }).methods.filter((m) => m.question === 'q02').length);
  });

  it('pulls focus back in when Tab is pressed from outside the dialog', () => {
    const { dialog } = setup();
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document.body, { key: 'Tab' });
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('picking a row calls onPick with its id', () => {
    const { dialog, onPick } = setup();
    fireEvent.click(within(dialog).getAllByRole('button', { name: new RegExp(`^${ALL[0].name}`) })[0]);
    expect(onPick).toHaveBeenCalledWith(ALL[0].id);
  });

  it('Esc closes; focus moves in and Tab wraps', () => {
    const opener = document.createElement('button'); document.body.append(opener); opener.focus();
    const { dialog, onClose } = setup();
    expect(dialog.contains(document.activeElement)).toBe(true);
    const items = [...dialog.querySelectorAll<HTMLElement>('select,input,button')];
    items[items.length - 1].focus();
    fireEvent.keyDown(items[items.length - 1], { key: 'Tab' });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('leaves Esc to the search palette when it is open', () => {
    const { onClose } = setup();
    const s = document.createElement('div'); s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', 'Search'); document.body.append(s);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    s.remove();
  });

  it('stays fast: a filter change on 300 rows renders well under 300 ms', () => {
    const { dialog } = setup();
    const t = performance.now();
    for (const v of ['q01', 'q02', '', 'q05', '']) fireEvent.change(within(dialog).getByLabelText('What you want'), { target: { value: v } });
    expect((performance.now() - t) / 5).toBeLessThan(300);
  });
});
