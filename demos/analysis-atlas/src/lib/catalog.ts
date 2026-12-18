import { accepts } from '@/lib/precheck/verdict';
import type { ColumnType, MethodStub, QuestionId } from '@/content/types';

export interface CatalogFilter { question?: QuestionId; outcome?: ColumnType; rows?: number }

// `minRows` is the file's row count; for techniques that check rows per group it is not converted (brief decision).
export function filterCatalog(stubs: MethodStub[], f: CatalogFilter): MethodStub[] {
  return stubs.filter((m) =>
    (!f.question || m.question === f.question) &&
    (!f.outcome || !m.tags || m.tags.outcome.length === 0 || m.tags.outcome.some((t) => accepts(t, f.outcome!))) &&
    (f.rows === undefined || !m.tags || m.tags.minRows <= f.rows));
}
