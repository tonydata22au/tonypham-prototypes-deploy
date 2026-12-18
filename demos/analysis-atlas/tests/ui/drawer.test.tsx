// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import type { MethodDetail, MethodStub } from '@/content/types';

const { stub, detail } = vi.hoisted(() => {
const stub = (id: string, source: MethodStub['source'] = 'brief'): MethodStub =>
  ({ id, name: `Name ${id}`, aliases: [], question: 'q01', summary: `Summary ${id}`, triggers: [`trigger ${id}`], source });
const detail = (id: string, over: Partial<MethodDetail> = {}): MethodDetail => ({
  id, analogy: 'Like a seesaw.',
  formula: { latex: '\\sym{rho}{\\rho} = 1', symbols: { rho: 'rank correlation' } },
  howToUse: { inputs: ['two columns'], steps: ['one', 'two', 'three'] },
  keyMetrics: [{ name: 'rho', range: '-1 to 1', meaning: 'strength' }], benefits: ['b1'],
  interpretingResults: { rules: [{ when: 'high', metric: 'rho', op: 'gt', value: 0.5, means: 'strong trend' }], answerTheQuestion: 'ans', nextAction: 'next' },
  watchOutFor: ['w1'], python: { snippet: 'print(1)', packages: ['scipy'] },
  realWorldExamples: [{ kind: 'typical', question: 'q', whatTheyDid: 'd' }], repos: [],
  sandbox: { kind: 'k', mode: 'illustrative', headline: 'rho', labels: { rho: 'ρ' },
    params: [{ key: 'n', label: 'How many', min: 5, max: 50, step: 1, default: 20 }],
    compute: (p) => ({ values: { rho: p.n / 25 }, chart: { type: 'bars', bars: [{ label: 'a', value: p.n }] } }) },
  ...over,
});
  return { stub, detail };
});
vi.mock('@/content/index', () => ({
  PACKS: [{ id: 'q01', methods: [stub('full'), stub('typ'), stub('res', 'research'), stub('stub-only')] }],
  loadDetails: async () => ({ full: detail('full'), typ: detail('typ'), res: detail('res') }),
}));
import { MethodDrawer } from '@/components/drawer/MethodDrawer';

afterEach(cleanup);
const openTab = async (name: string) => fireEvent.click(await screen.findByRole('tab', { name }));
describe('MethodDrawer', () => {
  it('shows the illustrative badge, the empty-repos text and the typical label', async () => {
    render(<MethodDrawer methodId="full" />);
    await openTab('Try it');
    expect(await screen.findByText('Illustrative: simulated numbers, not computed by this method')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('ρ = 0.8 → strong trend');
    await openTab('Evidence');
    expect(screen.getByText('No widely used implementation found')).toBeTruthy();
    expect(screen.getByText('Typical use (illustrative)')).toBeTruthy();
  });
  it('recomputes when a slider moves', async () => {
    render(<MethodDrawer methodId="full" />);
    await openTab('Try it');
    fireEvent.change(await screen.findByLabelText('How many'), { target: { value: '5' } });
    expect(screen.getByRole('status').textContent).toBe('Not enough variation to tell yet');
  });
  it('marks research methods', async () => {
    render(<MethodDrawer methodId="res" />);
    expect(await screen.findByText('New research')).toBeTruthy();
  });
  it('shows a coming-soon card for a stub', async () => {
    render(<MethodDrawer methodId="stub-only" />);
    expect(await screen.findByText('Full guide coming')).toBeTruthy();
    expect(screen.getByText('Summary stub-only')).toBeTruthy();
    expect(screen.getByText('trigger stub-only')).toBeTruthy();
  });
  it('highlights the legend row when a formula symbol is hovered', async () => {
    const { container } = render(<MethodDrawer methodId="full" />);
    await openTab('Try it');
    await waitFor(() => expect(container.querySelector('[data-sym="rho"]')).toBeTruthy());
    const row = container.querySelector('[data-legend="rho"]')!;
    expect(row.hasAttribute('data-active')).toBe(false);
    fireEvent.mouseOver(container.querySelector('[data-sym="rho"]')!);
    expect(row.hasAttribute('data-active')).toBe(true);
  });
  it('makes the scrollable Python block keyboard-focusable and named', async () => {
    const { container } = render(<MethodDrawer methodId="full" />);
    await waitFor(() => expect(container.querySelector('pre')).toBeTruthy()); // Result tab holds the Python quick start
    const pre = container.querySelector('pre')!;
    expect(pre.getAttribute('tabindex')).toBe('0');
    expect(pre.getAttribute('aria-label')).toBeTruthy();
  });
});
