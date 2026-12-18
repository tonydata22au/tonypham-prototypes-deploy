import { describe, it, expect } from 'vitest';
import { pickVerdict, bannerText, formatValue } from '@/lib/sandbox/verdict';
import { loadDetails } from '@/content';
import { KATEX_OPTIONS } from '@/lib/katex-options';
import type { SandboxSpec, VerdictRule } from '@/content/types';

const rule = (op: VerdictRule['op'], value: VerdictRule['value'], means: string = op): VerdictRule => ({ when: op, metric: 'm', op, value, means });
const pick = (r: VerdictRule, m: number) => pickVerdict([r], { values: { m } });

describe('pickVerdict', () => {
  it.each([
    ['lt', 1, 0.5, 1.5], ['lte', 1, 1, 1.5], ['gt', 1, 1.5, 0.5], ['gte', 1, 1, 0.5],
    ['between', [0.3, 0.7], 0.5, 0.9], ['abs-gte', 0.5, -0.6, 0.1], ['abs-lt', 0.5, -0.1, 0.6],
  ] as const)('%s', (op, value, hit, miss) => {
    const r = rule(op, value as VerdictRule['value']);
    expect(pick(r, hit)).toBe(r);
    expect(pick(r, miss)).toBeNull();
  });
  it('returns the first matching rule, and null when none match or the value is NaN', () => {
    const a = rule('gt', 0, 'a'), b = rule('gt', -1, 'b');
    expect(pickVerdict([a, b], { values: { m: 1 } })).toBe(a);
    expect(pickVerdict([a], { values: { m: NaN } })).toBeNull();
    expect(pickVerdict([a], { values: {} })).toBeNull();
  });
});

describe('bannerText', () => {
  const spec = { headline: 'rho', labels: { rho: 'ρ' } } as unknown as SandboxSpec;
  const r: VerdictRule = { when: '', metric: 'rho', op: 'gt', value: 0.7, means: 'strong upward trend' };
  it('formats to 3 significant figures', () => expect(bannerText(spec, { values: { rho: 0.8571 } }, r)).toBe('ρ = 0.857 → strong upward trend'));
  it.each([NaN, Infinity])('falls back for %s', (v) => expect(bannerText(spec, { values: { rho: v } }, r)).toBe('Not enough variation to tell yet'));
  it('falls back when no rule matches', () => expect(bannerText(spec, { values: { rho: 0.1 } }, null)).toBe('Not enough variation to tell yet'));
});

describe('KATEX_OPTIONS', () => {
  it('only trusts \\htmlData and defines \\sym', () => {
    expect(KATEX_OPTIONS.trust({ command: '\\htmlData' })).toBe(true);
    expect(KATEX_OPTIONS.trust({ command: '\\href' })).toBe(false);
    expect(KATEX_OPTIONS.macros['\\sym']).toBe('\\htmlData{sym=#1}{#2}');
  });
});

describe('number formatting in the banner and panel', () => {
  const spec = { kind: 'k', mode: 'real', headline: 'p', labels: { p: 'p-value' }, params: [], compute: () => ({ values: {} }) } as never;
  const rule = { when: 'w', metric: 'p', op: 'lt', value: 0.05, means: 'below 0.05' } as never;
  it('keeps 3 significant figures so 0.0496 does not read as 0.05', () => {
    expect(bannerText(spec, { values: { p: 0.0496 } }, rule)).toBe('p-value = 0.0496 → below 0.05');
  });
  it('shows tiny p-values as < 0.001, never scientific notation', () => {
    expect(bannerText(spec, { values: { p: 5.591e-10 } }, rule)).toBe('p-value = < 0.001 → below 0.05');
    expect(formatValue(5.591e-10, 'p-value')).toBe('< 0.001');
    expect(formatValue(0.0004, 'Effect')).toBe('0.0004');
  });
});

describe('e-value rule order', () => {
  it('exactly 3.5 reads as sturdy, as the rule text says', async () => {
    const { 'e-value': d } = await loadDetails('q06');
    expect(pickVerdict(d.interpretingResults.rules, { values: { evalueCi: 3.5 } })?.means).toMatch(/^sturdy/);
    expect(pickVerdict(d.interpretingResults.rules, { values: { evalueCi: 3.49 } })?.means).toMatch(/^moderately sturdy/);
  });
});
