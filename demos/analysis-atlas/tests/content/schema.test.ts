import { describe, it, expect } from 'vitest';
import { validateSchema, type Checklist } from '@/content/validate';
import type { MethodDetail, MethodStub, QuestionPack } from '@/content/types';
import { stubs } from '@/content/stub';
import { sliderText } from '@/lib/sandbox/slider-text';
import { renderTex } from '@/components/drawer/Formula';
import { undeclaredConstants, fixedKeys } from '../../scripts/lib/tools';

const tags = { objective: 'summarise', outcome: ['number' as const], inputs: [], shape: 'one-column' as const, minRows: 5, tier: 'baseline' as const, checks: ['min-rows' as const] };
const stub = (id: string, over: Partial<MethodStub> = {}): MethodStub =>
  ({ id, name: id, aliases: [id], question: 'q01', summary: 'Shows the typical value.', triggers: ['a', 'b', 'c'], source: 'brief', tags, ...over });
const constant = { key: 'mad-scale', value: '1.4826', kind: 'math' as const, promise: 'p', whatItIs: 'w', appliesWhen: ['a'], example: 'e', takeaway: 't', sourceUrl: 'https://example.com/a' };
const detail = (over: Partial<MethodDetail> = {}): MethodDetail => ({
  id: 'mean', analogy: 'a', formula: { latex: 'x', symbols: {} }, howToUse: { inputs: [], steps: [] }, keyMetrics: [], benefits: [],
  interpretingResults: { rules: [], answerTheQuestion: '', nextAction: '' }, watchOutFor: [], python: { snippet: '', packages: [] },
  realWorldExamples: [], repos: [],
  sandbox: { kind: 'k', mode: 'real', headline: 'v', labels: {}, compute: () => ({ values: {} }), prep: ['one', 'two'],
    params: [{ key: 'n', label: 'Sample size', min: 1, max: 9, step: 1, default: 3, meaning: 'How many rows', fromData: 'Your row count' }] },
  fitsWhen: ['one', 'two'], assumptions: [{ text: 'x', check: 'min-rows' }], fixedConstants: [constant],
  alternatives: [{ id: 'median', pickWhen: 'x' }], ...over,
});
const scope = [{ id: 'mean' }] as Checklist['methods'];
const packs = (s: MethodStub): QuestionPack[] => [{ id: 'q01', title: 'T', question: 'Q?', icon: 'x', nodes: [], methods: [s, stub('median')] }];
type Over = Partial<MethodDetail> & { tags?: MethodStub['tags']; sliderMeaning?: string | undefined; sliderLabel?: string; prep?: string[]; constant?: Partial<typeof constant> };
const errs = (o: Over = {}) => {
  const { tags: t, sliderMeaning, sliderLabel, prep, constant: c, ...rest } = o;
  const d = detail(rest);
  if ('sliderMeaning' in o) d.sandbox.params[0].meaning = sliderMeaning;
  if (sliderLabel) d.sandbox.params[0].label = sliderLabel;
  if (prep) d.sandbox.prep = prep;
  if (c) d.fixedConstants = [{ ...constant, ...c }];
  return validateSchema(packs(stub('mean', 'tags' in o ? { tags: t } : {})), { mean: d }, scope);
};

describe('validateSchema', () => {
  it('accepts a complete technique', () => expect(errs()).toEqual([]));
  it('needs tags', () => expect(errs({ tags: undefined })).toContain('mean: missing tags'));
  it('rejects an on-screen sentence over 35 words, but not one of 35 or code', () => {
    const w = (n: number) => Array.from({ length: n }, () => 'word').join(' ');
    expect(errs({ analogy: `${w(36)}.` }).some((e) => /^mean: .*sentence of \d+ words/.test(e))).toBe(true);
    expect(errs({ realWorldExamples: [{ kind: 'case', org: 'o', question: 'q', whatTheyDid: `${w(35)}. ${w(35)}.`, sourceTitle: 't', sourceUrl: 'https://x.org', year: 2020 }] })).toEqual([]);
    expect(errs({ python: { snippet: `${w(60)}.`, packages: [] } })).toEqual([]);
  });
  it('needs 2-3 fitsWhen', () => expect(errs({ fitsWhen: ['one'] })).toContain('mean: fitsWhen has 1, needs 2-3'));
  it('needs a real runner-up', () => {
    expect(errs({ alternatives: [{ id: 'mean', pickWhen: 'x' }] })).toContain('mean: alternative mean is the technique itself');
    expect(errs({ alternatives: [{ id: 'nope', pickWhen: 'x' }] })).toContain('mean: alternative nope does not exist');
  });
  it('matches assumption checks to tags.checks', () => expect(errs({ assumptions: [{ text: 'x', check: 'few-missing' }] })).toContain('mean: assumption check few-missing not in tags.checks'));
  it('needs slider text after overrides', () => expect(errs({ sliderMeaning: undefined })).toContain('mean: slider n needs meaning'));
  it('rejects the vague label "Noise"', () => expect(errs({ sliderLabel: 'Noise' })).toContain('mean: slider label "Noise" is too vague'));
  it('needs 2-3 prep steps', () => expect(errs({ prep: [] })).toContain('mean: prep has 0, needs 2-3'));
  it('needs a sourced, complete constant', () => expect(errs({ constant: { sourceUrl: 'x' } })).toContain('mean: constant mad-scale needs a sourceUrl'));
  it('reports a tags array that is missing instead of throwing', () => {
    const bad = (k: string) => ({ ...tags, [k]: undefined }) as unknown as MethodStub['tags'];
    for (const k of ['outcome', 'inputs', 'checks']) expect(errs({ tags: bad(k) })).toContain(`mean: tags.${k} is missing`);
  });
  it('finds an undeclared constant', () => {
    expect(undeclaredConstants('1.4826 \\cdot x')).toEqual(['1.4826']);
    expect(undeclaredConstants('\\fixed{mad-scale}{1.4826} \\cdot x')).toEqual([]);
    expect(fixedKeys('\\fixed{a}{1.96} + \\fixed{b}{2}')).toEqual(['a', 'b']);
  });
  it('renders \\fixed with a data-fixed attribute', () => expect(renderTex('\\fixed{k}{1.96}')).toContain('data-fixed="k"'));
});

describe('sliderText and stubs', () => {
  const spec = detail().sandbox;
  it('prefers the per-technique override', () => {
    const s = { ...spec, sliderHelp: { n: { meaning: 'mine' } } };
    expect(sliderText(s, s.params[0])).toEqual({ meaning: 'mine', fromData: 'Your row count' });
  });
  it('sets tags on a stub from the tags map', () =>
    expect(stubs('q01', [['mean', 'Mean', ['avg'], 'Typical value.', ['a']]], [], { mean: tags })[0].tags).toBe(tags));
});

describe('undeclaredConstants in the forms the content uses', () => {
  const flagged: [string, string][] = [
    ['1.4826', '1.4826 \\cdot x'], ['0.6745', '\\dfrac{0.6745\\,(\\sym{xi}{x_i} - \\sym{med}{m})}{s}'],
    ['1.96', '\\bar{x} \\pm 1.96\\, s'], ['1.645', 'z = 1.645'], ['2.576', '2.576 \\cdot se'],
    ['\\frac{\\pi^2}{3}', '\\sym{v}{v} = \\dfrac{\\pi^2}{3}'], ['\\pi^2 / 3', '\\pi^2 / 3'], ['3.29', '3.29 \\cdot x'],
    ['1.702', '\\sym{z}{z} \\cdot 1.702'], ['n - 3', '\\sym{n}{n} - 3'], ['p(1 - p)', '\\sym{p}{p}(1 - \\sym{p}{p})'],
    ['16\\sigma', '16\\sym{s}{\\sigma}'],
  ];
  it.each(flagged)('flags %s', (found, tex) => expect(undeclaredConstants(tex)).toEqual([found]));
  it('treats \\tfrac like \\frac', () => expect(undeclaredConstants('\\tfrac{\\pi^{2}}{3}')).toHaveLength(1));
  it('does not flag a declared constant', () => {
    for (const tex of ['\\fixed{k}{1.96}', '\\fixed{v}{\\dfrac{\\pi^2}{3}}', '\\fixed{m}{16\\sym{s}{\\sigma}} \\cdot x']) expect(undeclaredConstants(tex)).toEqual([]);
  });
});
