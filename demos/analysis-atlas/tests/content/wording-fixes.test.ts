import { describe, it, expect } from 'vitest';
import newsvendor from '@/content/q12/methods/newsvendor';
import nps from '@/content/q01/methods/net-promoter-score';

// Review round 1: two statements that were wrong at an edge.
describe('statistical wording', () => {
  it('newsvendor: the critical ratio is the chance of NOT selling out; selling out is 1 minus it', () => {
    const t = newsvendor.interpretingResults.answerTheQuestion;
    expect(t).toMatch(/chance of not selling out/i);
    expect(t).toMatch(/at or below/);
    expect(t).toMatch(/1 minus/);
    expect(t).not.toMatch(/chance of selling out equals/i);
  });
  it('net promoter score: the statement for a score of 0 does not claim more promoters than detractors', () => {
    const rules = nps.interpretingResults.rules;
    const zero = rules.find((r) => r.op === 'gte' && r.value === 0)!;
    expect(zero.means).toMatch(/at least as many/);
    expect(zero.means).not.toMatch(/more customers would recommend you than warn friends off/);
  });
});
