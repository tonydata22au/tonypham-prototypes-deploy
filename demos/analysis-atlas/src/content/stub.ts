import type { MethodStub, MethodTags, QuestionId } from './types';

/** id, name, aliases, one-sentence summary, everyday triggers */
export type StubRow = [id: string, name: string, aliases: string[], summary: string, triggers: string[]];

export const stubs = (question: QuestionId, rows: StubRow[], research: string[] = [], tags: Record<string, MethodTags> = {}): MethodStub[] =>
  rows.map(([id, name, aliases, summary, triggers]) =>
    ({ id, name, aliases, question, summary, triggers, source: research.includes(id) ? 'research' : 'brief', tags: tags[id] }));
