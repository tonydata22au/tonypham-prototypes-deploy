import { describe, it, expect } from 'vitest';
import checklistJson from '@/content/checklist.json';
import { PLAYBOOKS } from '@/content/playbooks';
import { SAMPLE_FILES, loadSample } from '@/content/samples';
import { validatePlaybooks, type Checklist } from '@/content/validate';
import type { Playbook } from '@/content/types';

const checklist = checklistJson as unknown as Checklist;
const clone = (): Playbook[] => JSON.parse(JSON.stringify(PLAYBOOKS));
const errorsFor = (edit: (p: Playbook) => void, id = 'analyse-a-survey') => {
  const pbs = clone(); edit(pbs.find((p) => p.id === id)!);
  return validatePlaybooks(pbs, checklist, SAMPLE_FILES);
};

describe('the shipped playbooks', () => {
  it('pass every rule', () => expect(validatePlaybooks(PLAYBOOKS, checklist, SAMPLE_FILES)).toEqual([]));
  it('are the eight agreed ids', () => expect(PLAYBOOKS.map((p) => p.id)).toEqual([
    'analyse-a-survey', 'reduce-churn', 'diagnose-a-sales-drop', 'pricing-and-revenue', 'run-an-ab-test', 'forecast-demand', 'segment-customers', 'credit-campaigns']));
  it('keep sentences under 35 words', () => {
    const texts: string[] = [];
    for (const p of PLAYBOOKS) {
      texts.push(p.decision);
      for (const c of p.checks) { texts.push(c.prompt); for (const o of c.options) texts.push(o.label, ...Object.values(o.warn ?? {})); }
      for (const e of Object.values(p.stages).flat()) texts.push(e.why);
      for (const c of p.tradeoffs.candidates) texts.push(c.moveUpWhen ?? '', c.heuristic ?? '');
    }
    for (const t of texts) for (const s of t.split(/(?<=[.!?])\s+/)) expect(s.split(/\s+/).length).toBeLessThan(35);
  });
  it('load every sample, about 200 rows, with a planted problem', async () => {
    for (const p of PLAYBOOKS) {
      const rows = (await loadSample(p.sampleDataset.file)).trim().split('\n');
      const header = rows[0].split(','); const body = rows.slice(1);
      expect(body.length).toBeGreaterThan(150); expect(body.length).toBeLessThan(260);
      expect(header).toContain(p.sampleDataset.outcome);
      if (p.sampleDataset.group) expect(header).toContain(p.sampleDataset.group);
      const col = (name: string) => body.map((r) => r.split(',')[header.indexOf(name)]);
      const nums = header.map((h) => col(h).map(Number));
      const skewOf = (v: number[]) => { const n = v.length, mu = v.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / n);
        return sd === 0 ? 0 : v.reduce((a, b) => a + ((b - mu) / sd) ** 3, 0) / n; };
      const numeric = nums.filter((v) => v.every((x) => !Number.isNaN(x)));
      const dup = new Set(body).size < body.length;
      const zeros = numeric.some((v) => v.filter((x) => x === 0).length / v.length > 0.3);
      const skewed = numeric.some((v) => skewOf(v) > 1);
      const g = p.sampleDataset.group;
      const small = g ? Object.values(col(g).reduce<Record<string, number>>((a, k) => ({ ...a, [k]: (a[k] ?? 0) + 1 }), {})).some((n) => n < 30) : false;
      expect(dup || zeros || skewed || small, p.id).toBe(true);
    }
  });
  it('are deterministic text', async () => expect(await loadSample('survey-sample.csv')).toBe(await loadSample('survey-sample.csv')));
  it('rejects an unknown sample', async () => { await expect(loadSample('nope.csv')).rejects.toThrow(); });
});

describe('validatePlaybooks, one broken fixture per rule', () => {
  it('unknown technique id', () => expect(errorsFor((p) => { p.stages.core[0] = { method: 'not-a-technique', why: 'x' }; }).join('\n')).toMatch(/unknown technique "not-a-technique"/));
  it('swap of a technique not in the default', () => expect(errorsFor((p) => { p.checks[0].options[1].swap = { 'cox-ph': 'anova' }; }).join('\n')).toMatch(/swap names "cox-ph".*not in the default/));
  it('remove of a technique not in the default', () => expect(errorsFor((p) => { p.checks[0].options[2].remove = ['cox-ph']; }).join('\n')).toMatch(/remove names "cox-ph".*not in the default/));
  it('swap target that does not exist', () => expect(errorsFor((p) => { p.checks[0].options[1].swap = { 'chi-square': 'ghost' }; }).join('\n')).toMatch(/unknown technique "ghost"/));
  it('check whose options change nothing', () => expect(errorsFor((p) => { p.checks[1].options = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]; }).join('\n')).toMatch(/no option changes the recipe/));
  it('no checks or more than two', () => {
    expect(errorsFor((p) => { p.checks = []; }).join('\n')).toMatch(/checks has 0/);
    expect(errorsFor((p) => { p.checks.push({ ...p.checks[0], id: 'x' }, { ...p.checks[0], id: 'y' }); }).join('\n')).toMatch(/checks has 4/);
  });
  it('13 techniques', () => expect(errorsFor((p) => { p.stages.core.push({ method: 'anova', why: 'x' }); }).join('\n')).toMatch(/13 techniques.*at most 12/));
  it('an empty stage', () => expect(errorsFor((p) => { p.stages.validate = []; }).join('\n')).toMatch(/stage validate has 0/));
  it('candidates out of tier order', () => expect(errorsFor((p) => { p.tradeoffs.candidates.reverse(); }).join('\n')).toMatch(/tier order/));
  it('a score of 6', () => expect(errorsFor((p) => { p.tradeoffs.candidates[0].scores.power = 6; }).join('\n')).toMatch(/score power is 6/));
  it('a missing sample file', () => expect(errorsFor((p) => { p.sampleDataset.file = 'missing.csv'; }).join('\n')).toMatch(/sample file "missing.csv"/));
  it('a candidate with three techniques', () => expect(errorsFor((p) => { p.tradeoffs.candidates[1].methods = ['anova', 'pearson', 'spearman']; }).join('\n')).toMatch(/candidate techniques has 3/));
  it('an entry with neither method nor step', () => expect(errorsFor((p) => { (p.stages.prep as unknown[])[0] = { why: 'x' }; }).join('\n')).toMatch(/method or a step/));
  it('each rule gives its own error', () => {
    const msgs = [
      errorsFor((p) => { p.stages.core[0] = { method: 'not-a-technique', why: 'x' }; }),
      errorsFor((p) => { p.tradeoffs.candidates.reverse(); }),
      errorsFor((p) => { p.sampleDataset.file = 'missing.csv'; }),
    ].map((e) => e.join('|'));
    expect(new Set(msgs).size).toBe(3);
  });
});

