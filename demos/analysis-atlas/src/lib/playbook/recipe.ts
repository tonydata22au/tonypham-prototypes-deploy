import type { Playbook, StageEntry, StageId } from '@/content/types';

export type Answers = Record<string, string>;            // check id -> option id
export interface Recipe { stages: Record<StageId, StageEntry[]>; warnings: Record<StageId, string[]>; final: boolean }

export const STAGES: StageId[] = ['prep', 'core', 'validate'];
const methodOf = (e: StageEntry) => ('method' in e ? e.method : undefined);
const sameEntry = (a: StageEntry, b: StageEntry) => ('method' in a ? methodOf(b) === a.method : 'step' in b && b.step === a.step);

/** Applies answers in check order: remove, then swap, then add, then warn. Never duplicates a technique. */
export function applyAnswers(pb: Playbook, answers: Answers): Recipe {
  const stages = Object.fromEntries(STAGES.map((s) => [s, pb.stages[s].map((e) => ({ ...e }))])) as Recipe['stages'];
  const warnings: Recipe['warnings'] = { prep: [], core: [], validate: [] };
  const has = (id: string) => STAGES.some((s) => stages[s].some((e) => methodOf(e) === id));
  for (const check of pb.checks) {
    const opt = check.options.find((o) => o.id === answers[check.id]);
    if (!opt) continue;
    for (const s of STAGES) {
      if (opt.remove) stages[s] = stages[s].filter((e) => !opt.remove!.includes(methodOf(e) ?? ''));
      const swap = opt.swap;
      if (swap) stages[s] = stages[s].flatMap((e) => {
        const to = swap[methodOf(e) ?? ''];
        if (!to) return [e];
        return has(to) ? [] : [{ ...e, method: to }];   // target already present: drop, do not duplicate
      });
    }
    for (const s of STAGES) for (const e of opt.add?.[s] ?? []) {
      if (!stages[s].some((x) => sameEntry(e, x)) && !('method' in e && has(e.method))) stages[s].push({ ...e });
    }
    for (const s of STAGES) if (opt.warn?.[s]) warnings[s].push(opt.warn[s]!);
  }
  return { stages, warnings, final: pb.checks.every((c) => c.id in answers) };
}

/** Unique technique ids in stage order (plain steps are skipped). */
export const recipeMethods = (r: Recipe): string[] =>
  [...new Set(STAGES.flatMap((s) => r.stages[s].map(methodOf).filter((m): m is string => !!m)))];

/** First stage each technique appears in: 1 prep, 2 core, 3 validate. */
export function stageBadges(r: Recipe): Record<string, 1 | 2 | 3> {
  const out: Record<string, 1 | 2 | 3> = {};
  STAGES.forEach((s, i) => r.stages[s].forEach((e) => { const m = methodOf(e); if (m && !(m in out)) out[m] = (i + 1) as 1 | 2 | 3; }));
  return out;
}
