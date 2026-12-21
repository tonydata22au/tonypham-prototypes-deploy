import { describe, it, expect } from 'vitest';
import { PACKS } from '@/content';
import { PLAYBOOKS } from '@/content/playbooks';
import { buildGraph, pathsTo } from '@/lib/tree/graph';
import { layoutVisible } from '@/lib/tree/layout';
import { applyAnswers, recipeMethods, stageBadges, type Answers } from '@/lib/playbook/recipe';

const graph = buildGraph(PACKS);
const litFor = (a: Answers, pbId = 'analyse-a-survey') => {
  const r = applyAnswers(PLAYBOOKS.find((p) => p.id === pbId)!, a);
  return { r, spec: { methods: recipeMethods(r), badges: stageBadges(r) } };
};

describe('layoutVisible with lit', () => {
  for (const pb of PLAYBOOKS) {
    const cases: Answers[] = [{}, ...pb.checks.flatMap((c) => c.options.map((o) => ({ [c.id]: o.id })))];
    for (const a of cases) it(`${pb.id} ${JSON.stringify(a)} lights every recipe leaf`, () => {
      const r = applyAnswers(pb, a);
      const { nodes } = layoutVisible(graph, ['root'], { methods: recipeMethods(r), badges: stageBadges(r) });
      for (const id of recipeMethods(r)) expect(nodes.find((n) => n.id === `m:${id}`)?.state).toBe('active');
    });
  }

  it('keeps all 12 questions and a root edge to each; unlit ones are dim', () => {
    const { spec } = litFor({});
    const { nodes, edges } = layoutVisible(graph, ['root'], spec);
    const qs = nodes.filter((n) => n.kind === 'question');
    expect(qs).toHaveLength(12);
    for (const q of qs) {
      const e = edges.find((x) => x.id === `root->${q.id}`);
      expect(e).toBeDefined();
      expect(e!.state).toBe(q.state === 'active' ? 'active' : 'dim');
    }
    expect(nodes.find((n) => n.id === 'q10')?.state).toBe('dim');
  });

  it('badges each lit leaf and rings only the focus leaf', () => {
    const { spec } = litFor({});
    const { nodes } = layoutVisible(graph, ['root'], { ...spec, focus: 'chi-square' });
    for (const id of Object.keys(spec.badges)) expect(nodes.find((n) => n.id === `m:${id}`)?.badge).toBe(spec.badges[id]);
    const focused = nodes.filter((n) => n.focus).map((n) => n.id);
    expect(focused).toEqual(['m:chi-square']);
  });

  it('draws exactly the lit-path edges as active, every root->question edge, and nothing else', () => {
    const { spec } = litFor({});
    const { nodes, edges } = layoutVisible(graph, ['root'], spec);
    const expectedActive = new Set<string>();
    for (const m of spec.methods) for (const path of pathsTo(graph, `m:${m}`)) path.forEach((id, i) => { if (i) expectedActive.add(`${path[i - 1]}->${id}`); });
    expect(new Set(edges.filter((e) => e.state === 'active').map((e) => e.id))).toEqual(expectedActive);
    const dim = edges.filter((e) => e.state === 'dim');
    expect(dim.length).toBeGreaterThan(0);
    for (const e of dim) expect(e.source).toBe('root'); // an unlit path never gets an edge
    for (const q of graph.nodes.get('root')!.children) expect(edges.some((e) => e.id === `root->${q}`)).toBe(true);
    expect(new Set(edges.map((e) => e.id)).size).toBe(edges.length);
    expect(edges.every((e) => nodes.some((n) => n.id === e.source) && nodes.some((n) => n.id === e.target))).toBe(true);
  });

  it('keeps root and the 12 questions normal when the recipe is empty', () => {
    const { nodes, edges } = layoutVisible(graph, ['root'], { methods: [], badges: {} });
    expect(nodes).toHaveLength(13);
    expect(nodes.every((n) => n.state === 'normal')).toBe(true);
    expect(edges).toHaveLength(12);
    expect(edges.every((e) => e.state === 'normal')).toBe(true);
  });

  it('is fast for the largest default recipe', () => {
    const biggest = PLAYBOOKS.map((p) => litFor({}, p.id)).sort((a, b) => b.spec.methods.length - a.spec.methods.length)[0];
    layoutVisible(graph, ['root'], biggest.spec);
    const t = performance.now();
    for (let i = 0; i < 5; i++) layoutVisible(graph, ['root'], biggest.spec);
    const per = (performance.now() - t) / 5;
    expect(per).toBeLessThan(100);
  });
});
