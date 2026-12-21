// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { useState } from 'react';
import type { MethodDetail, MethodStub, MethodTags } from '@/content/types';
import type { TabId } from '@/lib/route';

const { stub, detail } = vi.hoisted(() => {
  const tags: MethodTags = { objective: 'compare', outcome: ['ordered-scale'], inputs: ['category'], shape: 'many-groups', minRows: 20, tier: 'classical', checks: ['min-rows'] };
  const stub = (id: string): MethodStub => ({ id, name: `Name ${id}`, aliases: [], question: 'q01', summary: `Summary ${id}`, triggers: [], source: 'brief', tags });
  const detail = (id: string): MethodDetail => ({
    id, analogy: 'Like a seesaw.',
    formula: { latex: '\\sym{rho}{\\rho} = 1', symbols: { rho: 'rank correlation' } },
    howToUse: { inputs: ['two columns'], steps: ['one', 'two', 'three'] },
    keyMetrics: [{ name: 'rho', range: '-1 to 1', meaning: 'strength' }], benefits: ['b1'],
    interpretingResults: { rules: [{ when: 'high', metric: 'rho', op: 'gt', value: 0.5, means: 'strong trend' }], answerTheQuestion: 'ans', nextAction: 'next' },
    watchOutFor: ['w1'], python: { snippet: 'print(1)', packages: ['scipy'] },
    realWorldExamples: [{ kind: 'typical', question: 'q', whatTheyDid: 'd' }], repos: [],
    sandbox: { kind: 'k', mode: 'illustrative', headline: 'rho', labels: { rho: 'ρ' }, params: [{ key: 'n', label: 'How many', min: 5, max: 50, step: 1, default: 20 }],
      compute: (p) => ({ values: { rho: p.n / 25 }, chart: { type: 'bars', bars: [{ label: 'a', value: p.n }] } }) },
    fitsWhen: ['Your data is ranked'], assumptions: [{ text: 'Rows are independent', check: 'min-rows' }, { text: 'No ties' }],
    alternatives: [{ id: 'other', pickWhen: 'You expect a straight line' }], cues: { sql: 'SELECT 1', tool: 'Excel: =RANK()' },
  });
  return { stub, detail };
});
vi.mock('@/content/index', () => ({
  PACKS: [{ id: 'q01', methods: [stub('full'), stub('other')] }],
  loadDetails: async () => ({ full: detail('full'), other: detail('other') }),
}));
import { MethodDrawer } from '@/components/drawer/MethodDrawer';

afterEach(cleanup);
const from = { playbookId: 'pb', title: 'Analyse a survey', stage: 2 as const, why: 'It handles ranked answers' };

describe('MethodDrawer tabs', () => {
  it('every aria-controls names an element that exists', async () => {
    const { container } = render(<MethodDrawer methodId="full" />);
    await screen.findByRole('tab', { name: 'Result' });
    const ctl = [...container.querySelectorAll('[aria-controls]')];
    expect(ctl).toHaveLength(1);
    for (const el of ctl) expect(document.getElementById(el.getAttribute('aria-controls')!)).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Try it' }).hasAttribute('aria-controls')).toBe(false);
  });
  it('shows plain words for tags, never a raw slug', async () => {
    const { container } = render(<MethodDrawer methodId="full" />);
    await screen.findByText('Data it needs');
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/many-groups|ordered-scale/);
    expect(text).toContain('three or more groups');
    expect(text).toContain('a 1-to-5 style scale');
  });
  it('tabs are at least 44 px tall', async () => {
    render(<MethodDrawer methodId="full" />);
    for (const t of await screen.findAllByRole('tab')) expect(t.className).toContain('min-h-11');
  });
  it('switching tabs resets the scroll, and the panel is focusable', async () => {
    render(<MethodDrawer methodId="full" />);
    const dlg = (await screen.findByRole('dialog'));
    dlg.scrollTop = 120;
    fireEvent.click(screen.getByRole('tab', { name: 'Use it' }));
    expect(dlg.scrollTop).toBe(0);
    expect(screen.getByRole('tabpanel').getAttribute('tabindex')).toBe('0');
  });
  it('Home and End jump to the first and last tab', async () => {
    const Host = () => { const [t, setT] = useState<TabId>('use'); return <MethodDrawer methodId="full" tab={t} onTab={setT} />; };
    render(<Host />);
    const use = await screen.findByRole('tab', { name: 'Use it' });
    fireEvent.keyDown(use, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Evidence' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Evidence' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Result' }).getAttribute('aria-selected')).toBe('true');
  });
  it('opens on Result with exactly one tabpanel', async () => {
    render(<MethodDrawer methodId="full" />);
    await screen.findByText('Like a seesaw.');
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Result', 'Try it', 'Use it', 'Evidence']);
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'Result' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('slider')).toBeNull();
  });
  it('ArrowRight moves to Try it', async () => {
    const Host = () => { const [t, setT] = useState<TabId>('result'); return <MethodDrawer methodId="full" tab={t} onTab={setT} />; };
    render(<Host />);
    const result = await screen.findByRole('tab', { name: 'Result' });
    result.focus();
    fireEvent.keyDown(result, { key: 'ArrowRight' });
    const tryIt = screen.getByRole('tab', { name: 'Try it' });
    expect(tryIt.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tryIt);
    expect(screen.getByRole('tabpanel').getAttribute('id')).toBe(tryIt.getAttribute('aria-controls'));
    expect(screen.getByLabelText('How many')).toBeTruthy();
  });
  it('tab="try" opens the sandbox', async () => {
    render(<MethodDrawer methodId="full" tab="try" />);
    expect(await screen.findByLabelText('How many')).toBeTruthy();
  });
  it('shows "In this playbook:" only with from, plus the back-link', async () => {
    const { unmount } = render(<MethodDrawer methodId="full" />);
    await screen.findByText('In general:');
    expect(screen.queryByText('In this playbook:')).toBeNull();
    unmount();
    render(<MethodDrawer methodId="full" from={from} />);
    expect(await screen.findByText('In this playbook:')).toBeTruthy();
    expect(screen.getByText('It handles ranked answers')).toBeTruthy();
    expect(screen.getByText('← Analyse a survey · stage 2 of 3')).toBeTruthy();
  });
  it('shows assumptions with their flag, pitfalls, quick start and Copy', async () => {
    render(<MethodDrawer methodId="full" flags={{ 'min-rows': { check: 'min-rows', level: 'at-risk', rule: 'Only 8 rows' } }} />);
    await screen.findByText('Rows are independent');
    expect(screen.getByText(/Only 8 rows/)).toBeTruthy();
    expect(screen.getByText('w1')).toBeTruthy();
    expect(screen.getByText('print(1)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'SQL' }));
    expect(screen.getByText('SELECT 1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tool' }));
    expect(screen.getByText('Excel: =RANK()')).toBeTruthy();
  });
  it('Open on the runner-up calls onOpenMethod with alternatives[0].id', async () => {
    const onOpenMethod = vi.fn();
    render(<MethodDrawer methodId="full" onOpenMethod={onOpenMethod} />);
    const runner = (await screen.findByText(/You expect a straight line/)).closest('section')!;
    fireEvent.click(within(runner).getByRole('button', { name: /Open/ }));
    expect(onOpenMethod).toHaveBeenCalledWith('other');
  });
});
