// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import type { MethodDetail, MethodStub } from '@/content/types';

const { stub, detail } = vi.hoisted(() => {
  const stub = (id: string): MethodStub => ({ id, name: `Name ${id}`, aliases: [], question: 'q01', summary: `Summary ${id}`, triggers: [], source: 'brief' });
  const detail = (id: string, snippet: string): MethodDetail => ({
    id, analogy: 'Like a seesaw.',
    formula: { latex: '\\sym{rho}{\\rho} = 1', symbols: { rho: 'rank correlation' } },
    howToUse: { inputs: ['x'], steps: ['a', 'b', 'c'] },
    keyMetrics: [{ name: 'rho', range: '-1 to 1', meaning: 'strength' }], benefits: ['b1'],
    interpretingResults: { rules: [{ when: 'high', metric: 'rho', op: 'gt', value: 0.5, means: 'strong' }], answerTheQuestion: 'ans', nextAction: 'next' },
    watchOutFor: ['w1'], python: { snippet, packages: ['x'] },
    realWorldExamples: [{ kind: 'typical', question: 'q', whatTheyDid: 'd' }],
    repos: [{ fullName: 'scipy/scipy', role: 'implements' }, { fullName: 'nobody/not-in-snapshot', role: 'implements' }],
    sandbox: { kind: 'k', mode: 'illustrative', headline: 'rho', labels: { rho: 'ρ' }, params: [{ key: 'n', label: 'How many', min: 5, max: 50, step: 1, default: 20 }],
      compute: (p) => ({ values: { rho: p.n / 25 }, chart: { type: 'bars', bars: [{ label: 'a', value: p.n }] } }) },
  });
  return { stub, detail };
});
vi.mock('@/content/index', () => ({
  PACKS: [{ id: 'q01', methods: [stub('ran'), stub('unran')] }],
  loadDetails: async () => ({ ran: detail('ran', 'import numpy as np'), unran: detail('unran', 'import xgboost') }),
}));
import { MethodDrawer } from '@/components/drawer/MethodDrawer';

afterEach(cleanup);
const openTab = async (name: string) => fireEvent.click(await screen.findByRole('tab', { name }));
describe('MethodDrawer GitHub and Python sections', () => {
  it('shows the star count and date for a repo in the snapshot, and the fallback only for one that is not', async () => {
    render(<MethodDrawer methodId="ran" />);
    await openTab('Evidence');
    await screen.findByText('scipy/scipy');
    expect(screen.getAllByText(/★ [\d,]+, checked \d{4}-\d{2}-\d{2}/)).toHaveLength(1);
    expect(screen.getAllByText(/Star count not checked yet/)).toHaveLength(1);
  });
  it('warns only when the snippet uses packages outside the check environment', async () => {
    const note = /Not run in our checks: copy it into your own environment first/;
    const { unmount } = render(<MethodDrawer methodId="ran" />);
    await openTab('Result');
    await waitFor(() => expect(screen.getByLabelText('Python example')).toBeTruthy());
    expect(screen.queryByText(note)).toBeNull();
    unmount();
    render(<MethodDrawer methodId="unran" />);
    await openTab('Result');
    expect(await screen.findByText(note)).toBeTruthy();
  });
  it('Esc anywhere closes the drawer, unless the search palette is open', async () => {
    const onClose = vi.fn();
    render(<><MethodDrawer methodId="ran" onClose={onClose} /></>);
    await screen.findByRole('tab', { name: 'Evidence' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    const palette = document.createElement('div');
    palette.setAttribute('role', 'dialog'); palette.setAttribute('aria-label', 'Search');
    document.body.appendChild(palette);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    palette.remove();
  });
});
