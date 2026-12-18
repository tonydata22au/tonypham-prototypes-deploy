import { pack as q01 } from './q01/pack';
import { pack as q02 } from './q02/pack';
import { pack as q03 } from './q03/pack';
import { pack as q04 } from './q04/pack';
import { pack as q05 } from './q05/pack';
import { pack as q06 } from './q06/pack';
import { pack as q07 } from './q07/pack';
import { pack as q08 } from './q08/pack';
import { pack as q09 } from './q09/pack';
import { pack as q10 } from './q10/pack';
import { pack as q11 } from './q11/pack';
import { pack as q12 } from './q12/pack';
import type { MethodDetail, QuestionId, QuestionPack } from './types';

/** Eager packs (tree + stubs). Each question task adds its pack here. */
export const PACKS: QuestionPack[] = [q01, q02, q03, q04, q05, q06, q07, q08, q09, q10, q11, q12];

type DetailsModule = { default: Record<string, MethodDetail> };
/** One lazy chunk per question. Each question task adds `qNN: () => import('./qNN/details')`. */
const LOADERS: Partial<Record<QuestionId, () => Promise<DetailsModule>>> = {
  q01: () => import('./q01/details'),
  q02: () => import('./q02/details'),
  q03: () => import('./q03/details'),
  q04: () => import('./q04/details'),
  q05: () => import('./q05/details'),
  q06: () => import('./q06/details'),
  q07: () => import('./q07/details'),
  q08: () => import('./q08/details'),
  q09: () => import('./q09/details'),
  q10: () => import('./q10/details'),
  q11: () => import('./q11/details'),
  q12: () => import('./q12/details'),
};

export async function loadDetails(q: QuestionId): Promise<Record<string, MethodDetail>> {
  const load = LOADERS[q];
  return load ? (await load()).default : {};
}
