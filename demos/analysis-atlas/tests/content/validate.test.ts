import { describe, it, expect } from 'vitest';
import { validatePacks, validateDetails, type Checklist, type RepoSnapshot } from '@/content/validate';
import type { MethodDetail, MethodStub, QuestionPack, TreeNode } from '@/content/types';

const stub = (id: string, over: Partial<MethodStub> = {}): MethodStub => ({
  id, name: id, aliases: [id], question: 'q01', summary: 'Shows the typical value.', triggers: ['a', 'b', 'c'], source: 'brief', ...over,
});
const node = (id: string, children: string[], kind: TreeNode['kind'] = 'decision'): TreeNode => ({ id, kind, label: id, children });
const pack = (nodes: TreeNode[], methods: MethodStub[]): QuestionPack =>
  ({ id: 'q01', title: 'T', question: 'Q?', icon: 'x', nodes, methods });
const checklist = (ids: string[], over: Record<string, object> = {}): Checklist => ({
  questions: [{ id: 'q01', title: 'T', question: 'Q?' }],
  methods: ids.map((id) => ({ id, name: id, question: 'q01', group: 'g', batch: 'q01a', source: 'brief', ...over[id] })) as Checklist['methods'],
});
const okPack = () => pack([node('q01', ['d1'], 'question'), node('d1', ['m:x'])], [stub('x')]);

const detail = (over: Partial<MethodDetail> = {}): MethodDetail => ({
  id: 'x', analogy: 'a',
  formula: { latex: 'x', symbols: {} },
  howToUse: { inputs: ['i'], steps: ['1', '2', '3'] }, keyMetrics: [],
  benefits: ['a', 'b', 'c'],
  interpretingResults: { rules: [{ when: 'w', metric: 'm', op: 'lt', value: 1, means: 'x' }, { when: 'w', metric: 'm', op: 'gte', value: 1, means: 'y' }], answerTheQuestion: 'a', nextAction: 'n' },
  watchOutFor: ['a', 'b'], python: { snippet: 'print(1)', packages: [] },
  realWorldExamples: [{ kind: 'case', org: 'O', question: 'q', whatTheyDid: 'w', sourceTitle: 't', sourceUrl: 'https://example.com/a', year: 2020 }],
  repos: [{ fullName: 'a/b', role: 'implements' }],
  sandbox: { kind: 'k', mode: 'real', headline: 'v', labels: {}, compute: () => ({ values: {} }),
    params: [1, 2, 3, 4].map((i) => ({ key: `p${i}`, label: 'l', min: 0, max: 1, step: 0.1, default: 0.5 })) },
  ...over,
});
const snap: RepoSnapshot = { checkedAt: '2026-12-15', repos: { 'a/b': { stars: 1, url: 'https://github.com/a/b', description: null } } };
const run = (d: MethodDetail, cl = checklist(['x']), full = false) =>
  validateDetails([okPack()], { x: d }, snap, { full }, cl);
const has = (errs: string[], s: string) => expect(errs.join('\n')).toContain(s);

describe('validatePacks', () => {
  it('accepts a valid fixture', () => expect(validatePacks([okPack()], checklist(['x']))).toEqual([]));
  it('flags a missing checklist method', () => has(validatePacks([okPack()], checklist(['x', 'y'])), 'missing method y'));
  it('flags a decision with 8 children', () => {
    const kids = Array.from({ length: 8 }, (_, i) => `m:s${i}`);
    const p = pack([node('q01', ['d1'], 'question'), node('d1', kids)], kids.map((k) => stub(k.slice(2))));
    has(validatePacks([p], checklist(kids.map((k) => k.slice(2)))), 'too many children');
  });
  it('flags a method 6 edges below its question', () => {
    const p = pack([node('q01', ['n1'], 'question'), node('n1', ['n2']), node('n2', ['n3']), node('n3', ['n4']), node('n4', ['n5']), node('n5', ['m:x'])], [stub('x')]);
    has(validatePacks([p], checklist(['x'])), 'depth');
  });
  it('flags an unreachable stub', () => {
    const p = pack([node('q01', ['d1'], 'question'), node('d1', ['m:x'])], [stub('x'), stub('y')]);
    has(validatePacks([p], checklist(['x', 'y'])), 'unreachable');
  });
  it('flags a method missing under its alsoUnder question', () => {
    const p2: QuestionPack = { id: 'q02', title: 'T', question: 'Q?', icon: 'x', nodes: [node('q02', ['d2'], 'question'), node('d2', [])], methods: [] };
    const cl = checklist(['x'], { x: { alsoUnder: ['q02'] } });
    cl.questions.push({ id: 'q02', title: 'T', question: 'Q?' });
    has(validatePacks([okPack(), p2], cl), 'unreachable');
  });
  it('flags a short trigger list and a two-sentence summary', () => {
    const p = pack([node('q01', ['d1'], 'question'), node('d1', ['m:x'])], [stub('x', { triggers: ['a'], summary: 'One. Two.' })]);
    const e = validatePacks([p], checklist(['x'])).join('\n');
    expect(e).toContain('triggers'); expect(e).toContain('summary');
  });
});

describe('validateDetails', () => {
  it('accepts a valid fixture', () => expect(run(detail())).toEqual([]));
  it('flags 5 steps', () => has(run(detail({ howToUse: { inputs: [], steps: ['1', '2', '3', '4', '5'] } })), 'steps'));
  it('flags 2 benefits', () => has(run(detail({ benefits: ['a', 'b'] })), 'benefits'));
  it('flags 3 sliders', () => { const d = detail(); d.sandbox.params = d.sandbox.params.slice(0, 3); has(run(d), 'sliders'); });
  it('flags an empty sourceUrl', () => has(run(detail({ realWorldExamples: [{ kind: 'case', org: 'O', question: 'q', whatTheyDid: 'w', sourceTitle: 't', sourceUrl: '', year: 2020 }] })), 'sourceUrl'));
  it('flags a repo missing from the snapshot', () => has(run(detail({ repos: [{ fullName: 'z/z', role: 'implements' }] })), 'snapshot'));
  it('flags a research method without keyPaper', () => has(run(detail(), checklist(['x'], { x: { source: 'research' } })), 'keyPaper'));
  it('allows no repos only for delta-method', () => {
    has(run(detail({ repos: [] })), 'repos');
    const p = pack([node('q01', ['d1'], 'question'), node('d1', ['m:delta-method'])], [stub('delta-method')]);
    expect(validateDetails([p], { 'delta-method': detail({ id: 'delta-method', repos: [] }) }, snap, { full: false }, checklist(['delta-method']))).toEqual([]);
  });
  it('flags a missing detail when full', () => has(run(detail(), checklist(['x', 'y']), true), 'no detail y'));
  it('ignores missing details when not full', () => expect(run(detail(), checklist(['x', 'y']), false)).toEqual([]));
});
