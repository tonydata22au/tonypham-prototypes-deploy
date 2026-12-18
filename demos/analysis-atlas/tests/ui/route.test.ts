import { describe, it, expect } from 'vitest';
import { buildGraph } from '@/lib/tree/graph';
import { parseHash, toHash, type Target } from '@/lib/route';
import { packs } from '../tree/fixture';

const g = buildGraph(packs);
const PB = ['analyse-a-survey', 'other-playbook'];
describe('route', () => {
  it('parses method and node hashes', () => {
    expect(parseHash('#/m/q06-m', g)).toEqual({ kind: 'method', id: 'q06-m', tab: 'result' });
    expect(parseHash('#/n/q06', g)).toEqual({ kind: 'node', id: 'q06' });
    expect(parseHash('#/m/spearman')).toEqual({ kind: 'method', id: 'spearman', tab: 'result' });
  });
  it('parses a tab, and an unknown tab gives result', () => {
    expect(parseHash('#/m/q06-m/try', g)).toEqual({ kind: 'method', id: 'q06-m', tab: 'try' });
    expect(parseHash('#/m/q06-m/evidence', g)).toEqual({ kind: 'method', id: 'q06-m', tab: 'evidence' });
    expect(parseHash('#/m/q06-m/bogus', g)).toEqual({ kind: 'method', id: 'q06-m', tab: 'result' });
  });
  it('returns null for bad or unknown hashes', () => {
    for (const h of ['#/m/nope', '#/x/1', '#/m/', '', '#', '#/n/nope', '#/n/q06/extra', '#/m/nope/try']) expect(parseHash(h, g, PB)).toBeNull();
    expect(parseHash('#/m/')).toBeNull();
  });
  it('parses the playbook forms', () => {
    expect(parseHash('#/p', g, PB)).toEqual({ kind: 'playbook' });
    expect(parseHash('#/p/analyse-a-survey', g, PB)).toEqual({ kind: 'playbook', id: 'analyse-a-survey' });
    expect(parseHash('#/p/analyse-a-survey/m/q06-m', g, PB)).toEqual({ kind: 'playbook', id: 'analyse-a-survey', method: 'q06-m', tab: 'result' });
    expect(parseHash('#/p/analyse-a-survey/m/q06-m/try', g, PB)).toEqual({ kind: 'playbook', id: 'analyse-a-survey', method: 'q06-m', tab: 'try' });
  });
  it('opens a sensible state for bad deep links (Review Focus 4)', () => {
    expect(parseHash('#/p/nope', g, PB)).toEqual({ kind: 'playbook' });
    expect(parseHash('#/p/nope/m/q06-m', g, PB)).toEqual({ kind: 'playbook' });
    expect(parseHash('#/p/analyse-a-survey/m/nope', g, PB)).toEqual({ kind: 'playbook', id: 'analyse-a-survey' });
    expect(parseHash('#/p/analyse-a-survey/m/q06-m/bogus', g, PB)).toEqual({ kind: 'playbook', id: 'analyse-a-survey', method: 'q06-m', tab: 'result' });
    expect(parseHash('#/m/q06-m/bogus', g)).toEqual({ kind: 'method', id: 'q06-m', tab: 'result' });
  });
  it('rejects four or more segments, and keeps the meaning of the old #/m/a/b form', () => {
    for (const h of ['#/m/q06-m/try/extra', '#/m/q06-m/a/b/c', '#/n/q06/x/y']) expect(parseHash(h, g, PB)).toBeNull();
    // Old grammar: `#/m/a/b` was invalid. Now the second segment is a tab: an unknown tab gives result, an unknown method still gives null.
    expect(parseHash('#/m/q06-m/b', g)).toEqual({ kind: 'method', id: 'q06-m', tab: 'result' });
    expect(parseHash('#/m/nope/b', g)).toBeNull();
    expect(parseHash('#/p/analyse-a-survey/m/q06-m/try/extra', g, PB)).toEqual({ kind: 'playbook', id: 'analyse-a-survey' });
  });
  it('treats every playbook id as unknown when no ids are passed', () => {
    expect(parseHash('#/p/analyse-a-survey', g)).toEqual({ kind: 'playbook' });
  });
  it('round-trips toHash', () => {
    expect(toHash({ kind: 'node', id: 'q06' })).toBe('#/n/q06');
    expect(toHash({ kind: 'method', id: 'q06-m', tab: 'result' })).toBe('#/m/q06-m');
    expect(toHash({ kind: 'method', id: 'q06-m', tab: 'try' })).toBe('#/m/q06-m/try');
    expect(toHash({ kind: 'playbook' })).toBe('#/p');
    expect(toHash({ kind: 'playbook', id: 'analyse-a-survey' })).toBe('#/p/analyse-a-survey');
    expect(toHash({ kind: 'playbook', id: 'analyse-a-survey', method: 'q06-m', tab: 'use' })).toBe('#/p/analyse-a-survey/m/q06-m/use');
    const all: Target[] = [
      { kind: 'node', id: 'q06' }, { kind: 'method', id: 'q06-m', tab: 'evidence' }, { kind: 'method', id: 'q06-m', tab: 'result' },
      { kind: 'playbook' }, { kind: 'playbook', id: 'analyse-a-survey' },
      { kind: 'playbook', id: 'analyse-a-survey', method: 'q06-m', tab: 'try' }, { kind: 'playbook', id: 'analyse-a-survey', method: 'q06-m', tab: 'result' },
    ];
    for (const t of all) expect(parseHash(toHash(t), g, PB)).toEqual(t);
  });
});
