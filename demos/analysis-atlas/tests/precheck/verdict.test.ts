import { describe, it, expect } from 'vitest';
import { verdictFor, detectAnswers, flagsByCheck } from '@/lib/precheck/verdict';
import { parseCsv } from '@/lib/precheck/csv';
import { profileFile, type FileProfile, type ColumnProfile } from '@/lib/precheck/profile';
import { PACKS } from '@/content';
import { PLAYBOOKS, findPlaybook } from '@/content/playbooks';
import { applyAnswers, recipeMethods } from '@/lib/playbook/recipe';
import { loadSample } from '@/content/samples';
import type { MethodTags, CheckId, Playbook } from '@/content/types';

const col = (o: Partial<ColumnProfile> = {}): ColumnProfile => ({ type: 'number', filled: 100, distinct: 50, skew: 0, zeroShare: 0, beyondFences: 0, ...o });
const file = (o: Partial<Omit<FileProfile, 'outcome'>> & { outcome?: Partial<ColumnProfile> } = {}): FileProfile => {
  const { outcome, ...rest } = o;
  return { rows: 100, duplicates: 0, outcomeName: 'y', outcome: col(outcome), ...rest };
};
const tags = (checks: CheckId[], over: Partial<MethodTags> = {}): MethodTags =>
  ({ objective: 'o', outcome: ['number'], inputs: [], shape: 'one-column', minRows: 20, tier: 'baseline', checks, ...over });
const flag = (t: MethodTags, p: FileProfile, id: string) => verdictFor(t, p).flags.find((f) => f.check === id)!;

describe('threshold edges', () => {
  it('roughly-normal: 1 is ok, above 1 at risk, 2 at risk, above 2 no fit', () => {
    const t = tags(['roughly-normal']);
    const at = (skew: number) => flag(t, file({ outcome: { skew } }), 'roughly-normal').level;
    expect([at(1), at(-1.01), at(2), at(-2.01)]).toEqual(['ok', 'at-risk', 'at-risk', 'no-fit']);
  });
  it('no-extreme-outliers: 1% ok, above at risk, 5% at risk, above no fit', () => {
    const t = tags(['no-extreme-outliers']);
    const at = (b: number) => flag(t, file({ outcome: { beyondFences: b } }), 'no-extreme-outliers').level;
    expect([at(0.01), at(0.011), at(0.05), at(0.051)]).toEqual(['ok', 'at-risk', 'at-risk', 'no-fit']);
  });
  it('min-rows: at minRows ok, below at risk, below half no fit', () => {
    const t = tags([], { minRows: 20 });
    const at = (rows: number) => flag(t, file({ rows }), 'min-rows').level;
    expect([at(20), at(19), at(10), at(9)]).toEqual(['ok', 'at-risk', 'at-risk', 'no-fit']);
  });
  it('min-rows-per-group uses the smallest group', () => {
    const t = tags(['min-rows-per-group'], { minRows: 20 });
    const at = (n: number) => flag(t, file({ groupName: 'g', groupSizes: { a: 90, b: n } }), 'min-rows-per-group').level;
    expect([at(20), at(19), at(10), at(9)]).toEqual(['ok', 'at-risk', 'at-risk', 'no-fit']);
  });
  it('few-missing: 5% ok, above at risk, 30% at risk, above no fit', () => {
    const t = tags(['few-missing']);
    const at = (filled: number) => flag(t, file({ outcome: { filled } }), 'few-missing').level;
    expect([at(95), at(94), at(70), at(69)]).toEqual(['ok', 'at-risk', 'at-risk', 'no-fit']);
  });
  it('not-many-zeros: 30% ok, above at risk, 60% at risk, above no fit', () => {
    const t = tags(['not-many-zeros']);
    const at = (z: number) => flag(t, file({ outcome: { type: 'count', zeroShare: z } }), 'not-many-zeros').level;
    expect([at(0.3), at(0.31), at(0.6), at(0.61)]).toEqual(['ok', 'at-risk', 'at-risk', 'no-fit']);
  });
  it('interval-scale: 7 points at risk, 8 ok, never no fit', () => {
    const t = tags(['interval-scale'], { outcome: ['number'] });
    const at = (n: number) => flag(t, file({ outcome: { type: 'ordered-scale', scalePoints: n } }), 'interval-scale').level;
    expect([at(5), at(7), at(8), at(11)]).toEqual(['at-risk', 'at-risk', 'ok', 'ok']);
  });
  it('no-duplicates: any repeat is at risk, never no fit', () => {
    const t = tags(['no-duplicates']);
    expect(flag(t, file({ duplicates: 0 }), 'no-duplicates').level).toBe('ok');
    expect(flag(t, file({ duplicates: 1 }), 'no-duplicates').level).toBe('at-risk');
    expect(flag(t, file({ duplicates: 90 }), 'no-duplicates').level).toBe('at-risk');
  });
});

describe('interval-scale does not apply outside ordered scales', () => {
  const t = tags(['interval-scale']);
  it('is ok for category, yes-no, text and date outcomes', () => {
    for (const type of ['category', 'yes-no', 'text', 'date'] as const)
      expect(flag(t, file({ outcome: { type } }), 'interval-scale').level).toBe('ok');
  });
  it('is could not tell only when nothing is filled', () => {
    expect(flag(t, file({ outcome: { type: 'text', filled: 0 } }), 'interval-scale').level).toBe('unknown');
  });
});

describe('which checks run', () => {
  it('always outcome-type and min-rows; others only when listed', () => {
    expect(verdictFor(tags([]), file()).flags.map((f) => f.check)).toEqual(['outcome-type', 'min-rows']);
    expect(verdictFor(tags(['few-missing', 'no-duplicates']), file()).flags.map((f) => f.check)).toEqual(['outcome-type', 'min-rows', 'few-missing', 'no-duplicates']);
  });
  it('a clean file fits', () => expect(verdictFor(tags(['roughly-normal', 'few-missing']), file())).toMatchObject({ verdict: 'fits' }));
  it('the verdict is the worst flag', () => {
    expect(verdictFor(tags(['no-duplicates']), file({ duplicates: 2 })).verdict).toBe('at-risk');
    expect(verdictFor(tags(['few-missing', 'no-duplicates']), file({ duplicates: 2, outcome: { filled: 50 } })).verdict).toBe('no-fit');
  });
  it('every flag has a plain rule text', () => {
    const all: CheckId[] = ['roughly-normal', 'no-extreme-outliers', 'min-rows-per-group', 'interval-scale', 'few-missing', 'not-many-zeros', 'no-duplicates'];
    for (const f of verdictFor(tags(all), file()).flags) expect(f.rule.length).toBeGreaterThan(10);
  });
});

describe('outcome-type matching', () => {
  const at = (outcome: MethodTags['outcome'], type: ColumnProfile['type']) => flag(tags([], { outcome }), file({ outcome: { type } }), 'outcome-type').level;
  it('number accepts number, count and ordered-scale', () => {
    expect(['number', 'count', 'ordered-scale'].map((t) => at(['number'], t as never))).toEqual(['ok', 'ok', 'ok']);
    expect(at(['number'], 'category')).toBe('no-fit');
  });
  it('a count passes when the technique lists number', () => expect(at(['number'], 'count')).toBe('ok'));
  it('category accepts category, yes-no and ordered-scale', () => {
    expect(['category', 'yes-no', 'ordered-scale'].map((t) => at(['category'], t as never))).toEqual(['ok', 'ok', 'ok']);
    expect(at(['category'], 'number')).toBe('no-fit');
  });
  it('text accepts text and category', () => {
    expect([at(['text'], 'text'), at(['text'], 'category'), at(['text'], 'number')]).toEqual(['ok', 'ok', 'no-fit']);
  });
  it('other types accept only themselves; any listed type is enough', () => {
    expect([at(['yes-no'], 'yes-no'), at(['yes-no'], 'category'), at(['date'], 'date'), at(['count'], 'number'), at(['yes-no', 'number'], 'number')]).toEqual(['ok', 'no-fit', 'ok', 'no-fit', 'ok']);
  });
  it('time-to-event, network and location only: could not tell, never no fit', () => {
    for (const t of ['time-to-event', 'network', 'location'] as const) expect(at([t], 'number')).toBe('unknown');
    expect(at(['time-to-event', 'location'], 'text')).toBe('unknown');
    expect(at(['time-to-event', 'yes-no'], 'number')).toBe('no-fit');
  });
});

describe('a column the pre-check cannot measure', () => {
  it('constant column (NaN skew) is could-not-tell and at risk, not fits', () => {
    const r = verdictFor(tags(['roughly-normal']), file({ outcome: { skew: NaN } }));
    expect(flag(tags(['roughly-normal']), file({ outcome: { skew: NaN } }), 'roughly-normal').level).toBe('unknown');
    expect(r.verdict).toBe('at-risk');
  });
  it('a real constant column read end to end does not fit-pass', () => {
    const csv = parseCsv('y\n' + Array(40).fill('7').join('\n'));
    const r = verdictFor(tags(['roughly-normal', 'no-extreme-outliers', 'few-missing']), profileFile(csv, 'y'));
    expect(r.verdict).not.toBe('fits');
  });
  it('an all-blank outcome: few-missing no fit, measured checks could not tell', () => {
    const csv = parseCsv('g,y\n' + Array(40).fill('a,').join('\n'));
    const t = tags(['roughly-normal', 'no-extreme-outliers', 'interval-scale', 'few-missing', 'not-many-zeros']);
    const r = verdictFor(t, profileFile(csv, 'y', 'g'));
    const by = Object.fromEntries(r.flags.map((f) => [f.check, f.level]));
    expect(by).toMatchObject({ 'outcome-type': 'unknown', 'roughly-normal': 'unknown', 'no-extreme-outliers': 'unknown', 'interval-scale': 'unknown', 'few-missing': 'no-fit', 'not-many-zeros': 'unknown' });
    expect(r.verdict).toBe('no-fit');
  });
  it('all-blank outcome never fits even without few-missing listed', () => {
    const csv = parseCsv('y\n' + Array(40).fill('').join('\n') + '\n');
    expect(verdictFor(tags([], { outcome: ['text'] }), profileFile({ header: ['y'], rows: Array(40).fill(['']) }, 'y')).verdict).not.toBe('fits');
    expect(csv.header).toEqual(['y']);
  });
  it('min-rows-per-group: no group column or one group is could not tell', () => {
    const t = tags(['min-rows-per-group']);
    expect(flag(t, file(), 'min-rows-per-group').level).toBe('unknown');
    expect(flag(t, file({ groupName: 'g', groupSizes: { a: 100 } }), 'min-rows-per-group').level).toBe('unknown');
    expect(verdictFor(t, file({ groupName: 'g', groupSizes: { a: 100 } })).verdict).toBe('at-risk');
  });
  it('missing measures (undefined) are could not tell', () => {
    const t = tags(['no-extreme-outliers', 'not-many-zeros', 'roughly-normal']);
    const p = file({ outcome: { type: 'category', skew: undefined, zeroShare: undefined, beyondFences: undefined } });
    expect(verdictFor(t, p).flags.filter((f) => f.level === 'unknown').length).toBe(3);
  });
});

describe('flagsByCheck', () => {
  it('maps flags by check and drops outcome-type', () => {
    const m = flagsByCheck(verdictFor(tags(['few-missing']), file()).flags);
    expect(Object.keys(m).sort()).toEqual(['few-missing', 'min-rows']);
  });
});

describe('detectAnswers', () => {
  const pb = (checks: Playbook['checks']): Playbook => ({ id: 'x', title: 't', decision: 'd', aliases: [], triggers: [], checks, stages: { prep: [], core: [], validate: [] }, tradeoffs: { candidates: [] }, sampleDataset: { file: 'f', outcome: 'y' } });
  it('matches the outcome type', () => {
    const p = pb([{ id: 'c', prompt: 'p', detectFrom: 'outcome-type', options: [{ id: 'a', label: 'a', when: { types: ['ordered-scale'] } }, { id: 'b', label: 'b', when: { types: ['number', 'count'] } }] }]);
    expect(detectAnswers(p, file({ outcome: { type: 'ordered-scale' } }))).toEqual({ c: 'a' });
    expect(detectAnswers(p, file({ outcome: { type: 'count' } }))).toEqual({ c: 'b' });
    expect(detectAnswers(p, file({ outcome: { type: 'category' } }))).toEqual({});
  });
  it('matches the smallest group size and the zero share', () => {
    const p = pb([
      { id: 'g', prompt: 'p', detectFrom: 'group-size', options: [{ id: 'u', label: 'u', when: { below: 30 } }, { id: 'o', label: 'o', when: { atLeast: 30 } }] },
      { id: 'z', prompt: 'p', detectFrom: 'zero-share', options: [{ id: 'many', label: 'm', when: { atLeast: 0.3 } }, { id: 'few', label: 'f', when: { below: 0.3 } }] },
    ]);
    expect(detectAnswers(p, file({ groupSizes: { a: 90, b: 12 }, outcome: { zeroShare: 0.5 } }))).toEqual({ g: 'u', z: 'many' });
    expect(detectAnswers(p, file({ groupSizes: { a: 90, b: 30 }, outcome: { zeroShare: 0.1 } }))).toEqual({ g: 'o', z: 'few' });
  });
  it('skips a check it cannot measure or that has no match', () => {
    const p = pb([{ id: 'g', prompt: 'p', detectFrom: 'group-size', options: [{ id: 'u', label: 'u', when: { below: 30 } }] },
      { id: 'n', prompt: 'p', options: [{ id: 'a', label: 'a', when: { below: 1 } }] }]);
    expect(detectAnswers(p, file())).toEqual({});
    expect(detectAnswers(p, file({ groupSizes: { a: 50 } }))).toEqual({});
  });
  it('a blank outcome detects nothing', () => {
    const p = findPlaybook('analyse-a-survey')!;
    expect(detectAnswers(p, profileFile({ header: ['satisfaction', 'city'], rows: Array(40).fill(['', 'a']) }, 'satisfaction')).scale).toBeUndefined();
  });
});

describe('techniques with no answer column', () => {
  it('skip the outcome-type flag', () => {
    const p = profileFile({ header: ['y'], rows: Array(60).fill(['a']) }, 'y');
    const v = verdictFor({ objective: 'o', outcome: [], inputs: ['category'], shape: 'table', minRows: 30, tier: 'basic', checks: [] } as unknown as MethodTags, p);
    expect(v.flags.some((f) => f.check === 'outcome-type')).toBe(false);
  });
});

// Rows that stay "Does not fit" on a playbook's own sample, on purpose: spec 5.3 plants a problem in every sample.
const HONEST_NO_FIT: Record<string, string[]> = {
  'reduce-churn': ['uplift-meta-learners:min-rows', 'uplift-meta-learners:min-rows-per-group', 'two-proportion-z-test:min-rows-per-group'],
  'pricing-and-revenue': ['price-elasticity:no-extreme-outliers', 'welchs-t-test:roughly-normal', 'delta-method:no-extreme-outliers', 'monte-carlo-simulation:no-extreme-outliers'],
  'run-an-ab-test': ['welchs-t-test:roughly-normal', 'tost:roughly-normal'],
  'forecast-demand': ['lightgbm:min-rows'],
};

describe('sample datasets', () => {
  const tagsOf = new Map(PACKS.flatMap((p) => p.methods.map((m) => [m.id, m.tags] as const)));
  for (const pb of PLAYBOOKS) {
    describe(pb.id, async () => {
      const text = await loadSample(pb.sampleDataset.file.replace('.csv', '.csv'));
      const csv = parseCsv(text);
      const p = profileFile(csv, pb.sampleDataset.outcome, pb.sampleDataset.group);
      it('reads cleanly', () => { expect(csv.truncated).toBe(false); expect(csv.header).toContain(pb.sampleDataset.outcome); });
      it('gives at least one non-fits verdict in the default recipe', () => {
        const verdicts = recipeMethods(applyAnswers(pb, {})).map((id) => tagsOf.get(id)).filter((t): t is MethodTags => !!t).map((t) => verdictFor(t, p).verdict);
        expect(verdicts.length).toBeGreaterThan(0);
        expect(verdicts.some((v) => v !== 'fits')).toBe(true);
      });
      it('after the answers the sample itself detects, no technique reads "Does not fit" because of its outcome type', () => {
        const bad = recipeMethods(applyAnswers(pb, detectAnswers(pb, p))).flatMap((id) => {
          const t = tagsOf.get(id);
          return t ? verdictFor(t, p).flags.filter((f) => f.check === 'outcome-type' && f.level === 'no-fit').map(() => id) : [];
        });
        expect(bad).toEqual([]);
      });
      it('the only "Does not fit" rows left are the honest ones (heavy method on about 200 rows, or a planted data problem)', () => {
        const left = recipeMethods(applyAnswers(pb, detectAnswers(pb, p))).flatMap((id) => {
          const t = tagsOf.get(id);
          return t ? verdictFor(t, p).flags.filter((f) => f.level === 'no-fit').map((f) => `${id}:${f.check}`) : [];
        });
        expect(left.filter((x) => !HONEST_NO_FIT[pb.id]?.includes(x))).toEqual([]);
      });
      it('detected answers are unambiguous (no share within 3 points of its threshold)', () => {
        for (const c of pb.checks) if (c.detectFrom === 'zero-share') {
          const z = p.outcome.zeroShare!;
          for (const o of c.options) for (const t of [o.when?.atLeast, o.when?.below]) if (t !== undefined) expect(Math.abs(z - t)).toBeGreaterThan(0.03);
        }
      });
    });
  }
  it('the survey sample detects scale-points', async () => {
    const pb = findPlaybook('analyse-a-survey')!;
    const p = profileFile(parseCsv(await loadSample(pb.sampleDataset.file)), pb.sampleDataset.outcome, pb.sampleDataset.group);
    expect(detectAnswers(pb, p).scale).toBe('scale-points');
  });
  it('the demand sample detects many zero-sales periods', async () => {
    const pb = findPlaybook('forecast-demand')!;
    const p = profileFile(parseCsv(await loadSample(pb.sampleDataset.file)), pb.sampleDataset.outcome, pb.sampleDataset.group);
    expect(detectAnswers(pb, p)['zero-sales']).toBe('many-zeros');
  });
  it('churn is rare, clearly under 2%', async () => {
    const pb = findPlaybook('reduce-churn')!;
    const csv = parseCsv(await loadSample(pb.sampleDataset.file));
    const i = csv.header.indexOf('churned'), share = csv.rows.filter((r) => r[i] === 'yes').length / csv.rows.length;
    expect(share).toBeLessThan(0.02);
  });
});
