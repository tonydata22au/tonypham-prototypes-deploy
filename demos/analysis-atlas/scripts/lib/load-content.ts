import { existsSync, readFileSync } from 'node:fs';
import { PACKS, loadDetails } from '../../src/content';
import type { MethodDetail, QuestionId } from '../../src/content/types';
import type { Checklist, RepoSnapshot } from '../../src/content/validate';

const here = (p: string) => new URL(`../../${p}`, import.meta.url);

export const loadChecklist = (): Checklist => JSON.parse(readFileSync(here('src/content/checklist.json'), 'utf8'));

export function loadSnapshot(): RepoSnapshot {
  const f = here('src/content/repos.snapshot.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { checkedAt: '', repos: {} };
}

export async function loadAll() {
  const ids = PACKS.map((p) => p.id as QuestionId);
  const details: Record<string, MethodDetail> = Object.assign({}, ...(await Promise.all(ids.map(loadDetails))));
  return { packs: PACKS, details, checklist: loadChecklist(), snapshot: loadSnapshot() };
}
