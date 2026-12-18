import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';
import { ols } from '@/lib/stats/ols';
import type { MethodDetail, QuestionId, SandboxSpec } from '@/content/types';

const QS = Array.from({ length: 12 }, (_, i) => `q${String(i + 1).padStart(2, '0')}` as QuestionId);

/** Every slider at its min and max (others at default): no throw, and the banner never shows NaN or Infinity. */
function checkExtremes(id: string, spec: SandboxSpec, rules: MethodDetail['interpretingResults']['rules']) {
  // Joint extremes: all min, all max, and the two alternating mixes.
  const pick = (f: (i: number) => 'min' | 'max') => Object.fromEntries(spec.params.map((q, i) => [q.key, q[f(i)]]));
  for (const [name, p] of Object.entries({ allMin: pick(() => 'min'), allMax: pick(() => 'max'), mixA: pick((i) => (i % 2 ? 'max' : 'min')), mixB: pick((i) => (i % 2 ? 'min' : 'max')) })) {
    const o = spec.compute(p, createRng(42));
    expect(bannerText(spec, o, pickVerdict(rules, o)), `${id} ${name}`).not.toMatch(/NaN|Infinity/);
  }
  for (const s of spec.params) for (const v of [s.min, s.max]) {
    const p = Object.fromEntries(spec.params.map((q) => [q.key, q.default]));
    p[s.key] = v;
    const o = spec.compute(p, createRng(42));
    const text = bannerText(spec, o, pickVerdict(rules, o));
    expect(text, `${id} ${s.key}=${v}`).not.toMatch(/NaN|Infinity/);
  }
}

describe('sandbox extremes', () => {
  it('every loaded sandbox survives each slider at min and max', async () => {
    for (const q of QS) for (const [id, d] of Object.entries(await loadDetails(q))) checkExtremes(id, d.sandbox, d.interpretingResults.rules);
  });
  it('harness: a regression with n at its minimum degrades to the "not enough" banner', () => {
    const spec: SandboxSpec = {
      kind: 'regression', mode: 'real', headline: 'slope', labels: { slope: 'slope' },
      params: [{ key: 'n', label: 'n', min: 2, max: 30, step: 1, default: 20 }],
      compute: (p, rng) => {
        const n = p.n;
        if (n <= 2) return { values: { slope: NaN } }; // ols needs n > number of coefficients
        const x = Array.from({ length: n }, (_, i) => i), y = x.map((v) => 2 * v + rng.normal());
        return { values: { slope: ols(x.map((v) => [1, v]), y, ['b0', 'b1']).coef.b1 } };
      },
    };
    checkExtremes('fixture', spec, []);
    expect(bannerText(spec, spec.compute({ n: 2 }, createRng(42)), null)).toBe('Not enough variation to tell yet');
  });
});
