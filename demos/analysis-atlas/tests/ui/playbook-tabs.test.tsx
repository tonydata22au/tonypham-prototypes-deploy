// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within, act } from '@testing-library/react';

// A test can swap the sample text to check the outcome fallback; by default the real sample loads.
const sampleOverride = vi.hoisted(() => ({ text: null as string | null }));
vi.mock('@/content/samples', async (orig) => {
  const real = await orig<typeof import('@/content/samples')>();
  return { ...real, loadSample: (f: string) => (sampleOverride.text ? Promise.resolve(sampleOverride.text) : real.loadSample(f)) };
});
vi.mock('@/components/canvas/AtlasCanvas', () => ({ AtlasCanvas: () => <div data-testid="canvas" /> }));
import Page from '@/app/page';
import { atlas } from '@/lib/state/atlas-store';
import { parseCsv } from '@/lib/precheck/csv';
import { profileFile } from '@/lib/precheck/profile';

beforeEach(() => {
  window.matchMedia = ((q: string) => ({ matches: q.includes('768'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup(); vi.restoreAllMocks(); sampleOverride.text = null;
  act(() => { atlas.setProfile(null, null); atlas.setPalette(false); atlas.setMode('question'); atlas.openPlaybook(null); atlas.setMode('question'); });
});

const openSurvey = () => {
  render(<Page />);
  fireEvent.click(screen.getByRole('radio', { name: 'By business problem' }));
  fireEvent.click(screen.getByRole('button', { name: /Analyse a survey/ }));
};
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
const loadSample = async () => {
  fireEvent.click(screen.getByRole('button', { name: /Sample data \(made up\)/ }));
  await screen.findByText(/Your data at a glance/);
};

describe('What you have tab', () => {
  it('lists each recipe technique with its data needs and has the catalog link', () => {
    openSurvey(); tab('What you have');
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Chi-square test')).toBeTruthy();
    expect(within(panel).getAllByText(/At least \d+ rows/).length).toBeGreaterThan(3);
    expect(within(panel).getByRole('button', { name: 'Browse all techniques' })).toBeTruthy();
  });
});

describe('Check data tab', () => {
  it('shows the honesty line and the sample label verbatim', () => {
    openSurvey(); tab('Check data');
    expect(screen.getByText('Rules of thumb. Your file stays in this browser tab.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sample data (made up)' })).toBeTruthy();
  });

  it('a sample gives at least one "At risk" row and pre-selects the scale answer', async () => {
    openSurvey(); tab('Check data'); await loadSample();
    expect(within(screen.getByRole('tabpanel')).getAllByText('At risk').length).toBeGreaterThan(0);
    tab('Plan');
    expect((screen.getByRole('radio', { name: /1 to 5 or 1 to 10/ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getAllByText('Picked from your data').length).toBeGreaterThan(0);
  });

  it('lists an assumption with no check id as a question, never as passed', async () => {
    openSurvey(); tab('Check data'); await loadSample();
    expect((await within(screen.getByRole('tabpanel')).findAllByText(/For you to confirm/)).length).toBeGreaterThan(0);
  });

  it('lets the user change the proposed outcome column', async () => {
    openSurvey(); tab('Check data'); await loadSample();
    const outcome = screen.getByLabelText('Answer column') as HTMLSelectElement;
    expect(outcome.value).toBe('satisfaction');
    expect([...outcome.options].map((o) => o.value)).toContain('monthly_spend');
    fireEvent.change(outcome, { target: { value: 'monthly_spend' } });
    expect((screen.getByLabelText('Answer column') as HTMLSelectElement).value).toBe('monthly_spend');
    expect(screen.getByLabelText('Group column (optional)')).toBeTruthy();
  });

  it('a 6 MB file shows the size message', async () => {
    openSurvey(); tab('Check data');
    const big = new File([new Uint8Array(6 * 1024 * 1024)], 'big.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('Choose a CSV file'), { target: { files: [big] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/over 5 MB/);
  });

  it('reads a small file in the browser and shows its profile', async () => {
    openSurvey(); tab('Check data');
    const f = new File(['a,b\n1,x\n2,y\n3,x\n'], 'tiny.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('Choose a CSV file'), { target: { files: [f] } });
    await screen.findByText(/Your data at a glance/);
    expect(screen.getByText(/tiny\.csv/)).toBeTruthy();
  });

  it('a file that fails to load removes the earlier file\'s results instead of showing them next to the error', async () => {
    openSurvey(); tab('Check data');
    fireEvent.change(screen.getByLabelText('Choose a CSV file'), { target: { files: [new File(['a,b\n1,x\n2,y\n3,x\n'], 'tiny.csv', { type: 'text/csv' })] } });
    await screen.findByText(/Your data at a glance/);
    fireEvent.change(screen.getByLabelText('Choose a CSV file'), { target: { files: [new File([''], 'empty.csv', { type: 'text/csv' })] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/no rows, or is empty/);
    expect(screen.queryByText(/Your data at a glance/)).toBeNull();
    expect(screen.queryByText(/tiny\.csv/)).toBeNull();
  });

  it('loading a sample and choosing a file never use fetch, localStorage or sessionStorage', async () => {
    const f = vi.spyOn(globalThis, 'fetch');
    const l = vi.spyOn(Storage.prototype, 'setItem');
    openSurvey(); tab('Check data'); await loadSample();
    fireEvent.change(screen.getByLabelText('Choose a CSV file'), { target: { files: [new File(['a,b\n1,x\n2,y\n'], 'x.csv')] } });
    await waitFor(() => expect(screen.getByText(/x\.csv/)).toBeTruthy());
    expect(f).not.toHaveBeenCalled();
    expect(l).not.toHaveBeenCalled(); // Storage.prototype covers local and session storage
  });

  it('loading a sample and choosing a file also send nothing by XHR or beacon, and write nothing to storage or IndexedDB', async () => {
    const calls = [
      vi.spyOn(globalThis, 'fetch'),
      vi.spyOn(XMLHttpRequest.prototype, 'open'),
      vi.spyOn(localStorage, 'setItem'),
      vi.spyOn(sessionStorage, 'setItem'),
    ];
    // jsdom has no sendBeacon or indexedDB: install a spy so a call would be seen.
    const beacon = vi.fn(); Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
    const idb = vi.fn(); Object.defineProperty(globalThis, 'indexedDB', { value: { open: idb }, configurable: true });
    try {
      openSurvey(); tab('Check data'); await loadSample();
      fireEvent.change(screen.getByLabelText('Choose a CSV file'), { target: { files: [new File(['a,b\n1,x\n2,y\n'], 'x.csv')] } });
      await waitFor(() => expect(screen.getByText(/x\.csv/)).toBeTruthy());
      for (const c of calls) expect(c).not.toHaveBeenCalled();
      expect(beacon).not.toHaveBeenCalled();
      expect(idb).not.toHaveBeenCalled();
    } finally { Reflect.deleteProperty(navigator, 'sendBeacon'); Reflect.deleteProperty(globalThis, 'indexedDB'); }
  });
});

describe('Trade-offs tab', () => {
  it('has the honesty line, 3 candidate rows and the phased rollout', () => {
    openSurvey(); tab('Trade-offs');
    expect(screen.getByText("Scores are the author's judgement, not measurements.")).toBeTruthy();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(4); // header + 3
    expect(screen.getAllByText(/higher is better/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/A gap looks real and someone will act on it/)).toBeTruthy();
  });

  it('marks a candidate the answers removed as ruled out, never recommended', () => {
    openSurvey();
    fireEvent.click(screen.getByRole('radio', { name: 'Yes or no' })); // removes ordinal-logistic-regression
    tab('Trade-offs');
    expect(screen.getAllByText('Ruled out by your answers').length).toBeGreaterThan(0);
  });

  it('keeps an option that is only partly removed, and marks the removed names', () => {
    render(<Page />);
    fireEvent.click(screen.getByRole('radio', { name: 'By business problem' }));
    fireEvent.click(screen.getByRole('button', { name: /Reduce churn/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Only whether they left' })); // removes cox-ph and kaplan-meier, not logistic regression
    tab('Trade-offs');
    const row = screen.getAllByRole('row').find((r) => /Classic/.test(r.textContent ?? ''))!;
    expect(row.textContent).not.toMatch(/Ruled out by your answers/);
    expect(row.textContent).toMatch(/Logistic regression/);
    expect(row.textContent?.match(/\(removed\)/g)).toHaveLength(1); // cox-ph only: the plan no longer lists it
  });
});

describe('flags on the Result tab', () => {
  it('shows a flag next to an assumption after a sample loads', async () => {
    openSurvey(); tab('Check data'); await loadSample();
    tab('Plan');
    fireEvent.click(document.querySelector('[data-method="mann-whitney-u-test"]') as HTMLElement);
    await screen.findByText('Assumptions');
    await waitFor(() => expect(document.querySelector('[data-level]')).toBeTruthy());
  });
});

describe('review fixes (round 1)', () => {
  const chooseFile = (name: string, text: string) => fireEvent.change(screen.getByLabelText('Choose a CSV file'), { target: { files: [new File([text], name, { type: 'text/csv' })] } });

  it('a hand-set answer survives a picker change and gets no "Picked" note', async () => {
    openSurvey(); tab('Check data'); await loadSample();
    tab('Plan'); fireEvent.click(screen.getByRole('radio', { name: 'Yes or no' }));
    tab('Check data');
    fireEvent.change(screen.getByLabelText('Answer column'), { target: { value: 'monthly_spend' } });
    tab('Plan');
    expect((screen.getByRole('radio', { name: 'Yes or no' }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole('radio', { name: 'Yes or no' }).closest('fieldset')!.textContent).not.toMatch(/Picked from your data/);
  });

  it('choosing the group column as the outcome clears the group', async () => {
    openSurvey(); tab('Check data'); await loadSample();
    expect((screen.getByLabelText('Group column (optional)') as HTMLSelectElement).value).toBe('city');
    fireEvent.change(screen.getByLabelText('Answer column'), { target: { value: 'city' } });
    expect((screen.getByLabelText('Group column (optional)') as HTMLSelectElement).value).toBe('');
    expect(screen.queryByText(/Groups in/)).toBeNull();
  });

  it('a second file replaces which checks say "Picked from your data"', async () => {
    openSurvey(); tab('Check data'); await loadSample();
    chooseFile('n.csv', 'a,b\n1,x\n2,y\n3,x\n'); await screen.findByText(/n\.csv/);
    tab('Plan');
    expect(screen.getAllByText('Picked from your data')).toHaveLength(1); // only the scale check is readable without a group
  });

  it('clears an old error after a good file', async () => {
    openSurvey(); tab('Check data');
    fireEvent.change(screen.getByLabelText('Choose a CSV file'), { target: { files: [new File([new Uint8Array(6 * 1024 * 1024)], 'big.csv')] } });
    await screen.findByRole('alert');
    chooseFile('ok.csv', 'a,b\n1,x\n2,y\n'); await screen.findByText(/Your data at a glance/);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('falls back to the proposed outcome when the sample lacks the playbook column', async () => {
    sampleOverride.text = 'id,score\n1,10\n2,20\n3,10\n4,20\n';
    openSurvey(); tab('Check data'); await loadSample();
    expect((screen.getByLabelText('Answer column') as HTMLSelectElement).value).toBe('score');
  });

  it('the trade-offs table has a caption', () => {
    openSurvey(); tab('Trade-offs');
    expect(within(screen.getByRole('table')).getByText(/Trade-offs/i)).toBeTruthy();
  });

  describe('flags only while a playbook is open', () => {
    const setStale = () => act(() => { atlas.setProfile(profileFile(parseCsv('a,b\n1,x\n2,y\n'), 'a'), 'Sample data (made up)'); });
    it('shows none in question mode', async () => {
      render(<Page />); setStale();
      act(() => { atlas.openMethod('chi-square'); });
      await screen.findByText('Assumptions');
      expect(document.querySelector('[data-level]')).toBeNull();
    });
    it('shows none for a plain method link in business mode with no playbook', async () => {
      render(<Page />); setStale();
      act(() => { atlas.setMode('business'); atlas.openMethod('chi-square'); });
      await screen.findByText('Assumptions');
      expect(document.querySelector('[data-level]')).toBeNull();
    });
  });
});
