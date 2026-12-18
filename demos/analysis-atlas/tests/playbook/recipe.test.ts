import { describe, it, expect } from 'vitest';
import { applyAnswers, recipeMethods, stageBadges } from '@/lib/playbook/recipe';
import { findPlaybook, PLAYBOOKS } from '@/content/playbooks';
import { PACKS } from '@/content';
import type { Playbook } from '@/content/types';

const survey = findPlaybook('analyse-a-survey')!;
const m = (id: string) => ({ method: id, why: 'why' });
const fixture = (over: Partial<Playbook> = {}): Playbook => ({
  id: 'fx', title: 'Fixture', decision: 'd', aliases: [], triggers: [],
  stages: { prep: [m('a')], core: [m('b'), m('c')], validate: [m('d')] },
  checks: [
    { id: 'k1', prompt: 'p', options: [{ id: 'swap-b', label: 'l', swap: { b: 'c' } }, { id: 'swap-d', label: 'l', swap: { b: 'z' } }] },
    { id: 'k2', prompt: 'p', options: [{ id: 'cut', label: 'l', remove: ['d'], warn: { validate: 'careful' }, add: { core: [m('z'), m('c')] } }] },
  ],
  tradeoffs: { candidates: [] }, sampleDataset: { file: 'x.csv', outcome: 'y' }, ...over,
});

describe('applyAnswers', () => {
  it('default recipe is not final', () => expect(applyAnswers(survey, {}).final).toBe(false));
  it('is final once every check is answered', () => {
    const answers = Object.fromEntries(survey.checks.map((c) => [c.id, c.options[0].id]));
    expect(applyAnswers(survey, answers).final).toBe(true);
  });
  it('numbers swaps to Welch', () => {
    const r = recipeMethods(applyAnswers(survey, { scale: 'numbers' }));
    expect(r).toContain('welchs-t-test'); expect(r).not.toContain('mann-whitney-u-test');
  });
  it('under 30 swaps to Fisher and warns', () => {
    const r = applyAnswers(survey, { 'group-size': 'under-30' });
    expect(recipeMethods(r)).toContain('fisher-exact'); expect(r.warnings.core.length).toBe(1);
  });
  it('yes-no removes rank tests and adds logistic regression and the z-test in core', () => {
    const r = applyAnswers(survey, { scale: 'yes-no' });
    expect(recipeMethods(r)).not.toContain('kruskal-wallis');
    expect(r.stages.core.map((e) => ('method' in e ? e.method : ''))).toEqual(expect.arrayContaining(['logistic-regression', 'two-proportion-z-test']));
  });
  it('keeps the why of a swapped entry and its place', () => {
    const before = survey.stages.core.findIndex((e) => 'method' in e && e.method === 'mann-whitney-u-test');
    const r = applyAnswers(survey, { scale: 'numbers' });
    // chi-square (one entry before it) is removed by this answer, so the swapped entry moves up one place.
    expect(r.stages.core[before - 1]).toEqual({ method: 'welchs-t-test', why: (survey.stages.core[before] as { why: string }).why });
  });
  it('never duplicates a technique', () => {
    // swap target "c" is already present: the entry is dropped; add skips "c" too
    const r = applyAnswers(fixture(), { k1: 'swap-b', k2: 'cut' });
    const all = recipeMethods(r);
    expect(all.filter((x) => x === 'c')).toHaveLength(1);
    expect(new Set(all).size).toBe(all.length);
  });
  it('two checks on the same technique do not clash', () => {
    const r = applyAnswers(fixture(), { k1: 'swap-d' });   // b -> z
    expect(recipeMethods(r)).toEqual(['a', 'z', 'c', 'd']);
  });
  it('marks an emptied stage', () => {
    const pb = fixture({ checks: [{ id: 'k', prompt: 'p', options: [{ id: 'cut', label: 'l', remove: ['d'] }] }] });
    expect(applyAnswers(pb, { k: 'cut' }).stages.validate).toEqual([]);
  });
  it('ignores an unknown answer', () => expect(applyAnswers(survey, { scale: 'nope' }).stages).toEqual(survey.stages));
  it('does not change the playbook', () => {
    const copy = JSON.stringify(survey); applyAnswers(survey, { scale: 'numbers', 'group-size': 'under-30' });
    expect(JSON.stringify(survey)).toBe(copy);
  });
});

describe('recipe helpers', () => {
  it('badges each method by its first stage', () => expect(stageBadges(applyAnswers(survey, {}))['survey-data-checks']).toBe(1));
  it('badges core and validate stages', () => {
    const b = stageBadges(applyAnswers(survey, {}));
    expect(b['chi-square']).toBe(2); expect(b['benjamini-hochberg']).toBe(3);
  });
  it('lists unique ids in stage order and skips plain steps', () => {
    const ids = recipeMethods(applyAnswers(survey, {}));
    expect(ids[0]).toBe('survey-data-checks'); expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((x) => !x.includes(' '))).toBe(true);
  });
});

describe('every answer keeps the recipe consistent with its outcome type', () => {
  // A technique with no answer-column tag (chi-square) is judged by the data it needs (`inputs`), so it cannot slip through. Free-text comments are not an answer column, so they are left out.
  const tagsOf = new Map(PACKS.flatMap((pk) => pk.methods.map((x) => [x.id, x.tags && { outcome: x.tags.outcome.length ? x.tags.outcome : x.tags.inputs.filter((i) => i !== 'text') }] as const)));
  const ACCEPTS: Record<string, string[]> = { number: ['number', 'count', 'ordered-scale'], category: ['category', 'yes-no', 'ordered-scale'], text: ['text', 'category'] };
  const accepts = (want: string, got: string) => (ACCEPTS[want] ?? [want]).includes(got);
  // Every playbook: an answer that names a column type must not leave a technique for another type (review round 1, I4).
  for (const pb of PLAYBOOKS) for (const c of pb.checks) for (const o of c.options) {
    const types = o.when?.types;
    if (!types?.length) continue;
    it(`${pb.id}/${c.id}/${o.id}: no technique contradicts the answer`, () => {
      const ids = recipeMethods(applyAnswers(pb, { [c.id]: o.id }));
      const bad = ids.filter((id) => { const t = tagsOf.get(id)?.outcome ?? []; return t.length > 0 && !t.some((x) => types.some((y) => accepts(x, y))); });
      expect(bad).toEqual([]);
    });
  }
});

describe('answers that name no column type still drop the techniques they contradict (review round 1, I4)', () => {
  const left = (id: string, answers: Record<string, string>) => recipeMethods(applyAnswers(findPlaybook(id)!, answers));
  it.each([
    ['pricing-and-revenue', { 'price-evidence': 'say-only' }, ['price-elasticity', 'quantile-regression', 'spearman', 'welchs-t-test', 'delta-method', 'monte-carlo-simulation']],
    ['analyse-a-survey', { scale: 'yes-no' }, ['cronbachs-alpha']],
    ['analyse-a-survey', { scale: 'numbers' }, ['cronbachs-alpha', 'chi-square']],
    ['segment-customers', { 'column-types': 'numbers-only' }, ['chi-square']],
    ['forecast-demand', { 'zero-sales': 'many-zeros' }, ['holt-winters', 'prophet', 'sarima', 'stl-decomposition']],
    ['analyse-a-survey', { scale: 'yes-no', 'group-size': 'under-30' }, ['two-proportion-z-test']],
    ['segment-customers', { 'column-types': 'survey-answers' }, ['rfm']],
    ['forecast-demand', { 'short-history': 'short' }, ['holt-winters', 'prophet', 'sarima', 'stl-decomposition']],
    ['credit-campaigns', { 'data-grain': 'weekly-totals' }, ['funnel-decomposition']],
  ] as const)('%s %j keeps none of %j', (id, answers, gone) => {
    const kept = left(id, answers as Record<string, string>);
    expect(gone.filter((g) => kept.includes(g))).toEqual([]);
  });
  it('mostly-zero sales keep a technique in every stage and warn that smoothing reads a zero week as a real low', () => {
    const r = applyAnswers(findPlaybook('forecast-demand')!, { 'zero-sales': 'many-zeros' });
    for (const s of ['prep', 'core', 'validate'] as const) expect(r.stages[s].length).toBeGreaterThan(0);
    expect(recipeMethods(r)).toContain('croston');
    expect(r.warnings.core.join(' ')).toMatch(/zero (week|period)s? .*real low/);
  });
  it('the A/B money answer offers a skew-friendly test next to Welch', () => {
    const r = applyAnswers(findPlaybook('run-an-ab-test')!, { metric: 'money' });
    expect(recipeMethods(r)).toEqual(expect.arrayContaining(['welchs-t-test', 'permutation-test']));
  });
  it('an answer that empties a stage leaves a plain step in it', () => {
    for (const [id, a] of [['pricing-and-revenue', { 'price-evidence': 'say-only' }], ['credit-campaigns', { 'data-grain': 'weekly-totals' }]] as const) {
      const r = applyAnswers(findPlaybook(id)!, a);
      for (const s of ['prep', 'core', 'validate'] as const) expect(r.stages[s].length).toBeGreaterThan(0);
    }
  });
});
