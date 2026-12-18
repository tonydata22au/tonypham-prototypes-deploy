// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { buildGraph } from '@/lib/tree/graph';
import { createAtlasStore } from '@/lib/state/atlas-store';
import { packs } from '../tree/fixture';
import type { FileProfile } from '@/lib/precheck/profile';

const mk = () => createAtlasStore(buildGraph(packs), { stepMs: 0, hash: false });
describe('atlas store', () => {
  it('opens nodes keeping the path to the parent', () => {
    const s = mk();
    s.openNode('q06'); s.openNode('q06-a');
    expect(s.getState().openPath).toEqual(['root', 'q06', 'q06-a']);
    s.openNode('q06-b');
    expect(s.getState().openPath).toEqual(['root', 'q06', 'q06-b']);
  });
  it('opens a method on its canonical path and closes the drawer', () => {
    const s = mk();
    s.openMethod('q03-m');
    expect(s.getState()).toMatchObject({ openPath: ['root', 'q03', 'q03-a', 'm:q03-m'], drawerMethodId: 'q03-m' });
    s.closeDrawer();
    expect(s.getState().drawerMethodId).toBeNull();
  });
  it('keeps a tab for the open method; opening another method resets it to result', () => {
    const s = mk();
    s.openMethod('q03-m');
    expect(s.getState().drawerTab).toBe('result');
    s.setTab('try');
    expect(s.getState().drawerTab).toBe('try');
    s.openMethod('q06-m');
    expect(s.getState().drawerTab).toBe('result');
  });
  it('opens the method panel and tab from a playbook hash, and keeps the playbook id', async () => {
    const s = mk();
    await s.initFromHash('#/m/q06-m/evidence');
    expect(s.getState()).toMatchObject({ drawerMethodId: 'q06-m', drawerTab: 'evidence', playbookId: null });
    const t = mk();
    await t.initFromHash('#/p/nope/m/q06-m'); // unknown playbook: no panel, no error
    expect(t.getState().drawerMethodId).toBeNull();
  });
  it('a hash that changes the tab of the open method switches the tab in place', async () => {
    const s = mk();
    s.openMethod('q06-m');
    s.setTab('try');
    await s.initFromHash('#/m/q06-m/use');
    expect(s.getState()).toMatchObject({ drawerMethodId: 'q06-m', drawerTab: 'use' });
    await s.initFromHash('#/m/q06-m/bogus');
    expect(s.getState().drawerTab).toBe('result');
  });
  it('opening a method leaf node opens the drawer', () => {
    const s = mk();
    s.openNode('q06'); s.openNode('q06-a'); s.openNode('m:q06-m');
    expect(s.getState().drawerMethodId).toBe('q06-m');
  });
  it('plays a path to its end and notifies subscribers', async () => {
    const s = mk();
    let n = 0; s.subscribe(() => n++);
    await s.play(['root', 'q06', 'q06-a']);
    expect(s.getState()).toMatchObject({ openPath: ['root', 'q06', 'q06-a'], playing: false });
    expect(n).toBeGreaterThan(2);
  });
  it('toggles the palette and goTo sets the path', () => {
    const s = mk();
    s.setPalette(true); expect(s.getState().paletteOpen).toBe(true);
    s.goTo(['root', 'q02']); expect(s.getState().openPath).toEqual(['root', 'q02']);
  });
});

describe('atlas store: mode, playbook, answers, profile', () => {
  const profile = { rows: 10, duplicates: 0, outcomeName: 'score', outcome: { type: 'number', filled: 10, distinct: 5 } } as unknown as FileProfile;
  it('starts in question mode with nothing loaded', () => {
    expect(mk().getState()).toMatchObject({ mode: 'question', playbookId: null, answers: {}, detected: [], profile: null, datasetLabel: null });
  });
  it('openPlaybook sets business mode and clears answers, profile and drawer', () => {
    const s = mk();
    s.openMethod('q06-m');
    s.setProfile(profile, 'a.csv', { scale: 'numbers' });
    s.answer('group-size', '30-plus');
    s.openPlaybook('analyse-a-survey');
    expect(s.getState()).toMatchObject({ mode: 'business', playbookId: 'analyse-a-survey', answers: {}, detected: [], profile: null, datasetLabel: null, drawerMethodId: null });
  });
  it('openPlaybook(null) keeps business mode and shows the cards', () => {
    const s = mk();
    s.openPlaybook('analyse-a-survey'); s.openPlaybook(null);
    expect(s.getState()).toMatchObject({ mode: 'business', playbookId: null });
  });
  it('openMethod keeps the playbook; closeDrawer returns to its panel', () => {
    const s = mk();
    s.openPlaybook('analyse-a-survey'); s.openMethod('q06-m');
    expect(s.getState()).toMatchObject({ playbookId: 'analyse-a-survey', drawerMethodId: 'q06-m', drawerTab: 'result' });
    s.closeDrawer();
    expect(s.getState()).toMatchObject({ playbookId: 'analyse-a-survey', drawerMethodId: null });
  });
  it('setMode(question) clears playbook and drawer; setMode(business) closes an open drawer (focus 5)', () => {
    const s = mk();
    s.openPlaybook('analyse-a-survey'); s.openMethod('q06-m'); s.setMode('question');
    expect(s.getState()).toMatchObject({ mode: 'question', playbookId: null, drawerMethodId: null });
    s.openMethod('q03-m'); s.setMode('business');
    expect(s.getState()).toMatchObject({ mode: 'business', drawerMethodId: null });
  });
  it('setProfile merges detected answers and records their ids; answer() removes the id', () => {
    const s = mk();
    s.openPlaybook('analyse-a-survey');
    s.setProfile(profile, 'a.csv', { scale: 'numbers', 'group-size': 'under-30' });
    expect(s.getState()).toMatchObject({ profile, datasetLabel: 'a.csv', answers: { scale: 'numbers', 'group-size': 'under-30' } });
    expect([...s.getState().detected].sort()).toEqual(['group-size', 'scale']);
    s.answer('scale', 'yes-no');
    expect(s.getState().answers.scale).toBe('yes-no');
    expect(s.getState().detected).toEqual(['group-size']);
  });
  it('a second file drops the first file\'s detected answers it does not detect, and keeps hand-set ones', () => {
    const s = mk();
    s.setProfile(profile, 'a.csv', { scale: 'numbers', 'group-size': 'under-30' });
    s.answer('scale', 'yes-no'); // hand-set: no longer "detected"
    s.setProfile(profile, 'b.csv', { scale: 'scale-points' });
    expect(s.getState().answers).toEqual({ scale: 'scale-points' }); // group-size was auto-picked from file a only
    expect(s.getState().detected).toEqual(['scale']);
    s.answer('scale', 'yes-no');
    s.setProfile(profile, 'c.csv', {});
    expect(s.getState().answers).toEqual({ scale: 'yes-no' }); // the user's own answer stays
  });
  it('setProfile(null, null) clears detected and keeps the answers', () => {
    const s = mk();
    s.setProfile(profile, 'a.csv', { scale: 'numbers' });
    s.setProfile(null, null);
    expect(s.getState()).toMatchObject({ profile: null, datasetLabel: null, detected: [], answers: { scale: 'numbers' } });
  });
  it('switching to business mode resets the open path to the root (final review M1)', () => {
    const s = mk();
    s.openNode('q06'); s.openNode('q06-a');
    expect(s.getState().openPath.length).toBeGreaterThan(1);
    s.setMode('business');
    expect(s.getState().openPath).toEqual(['root']);
  });
  it('keeps the hash while a question-trail animation plays (final review M2)', async () => {
    const s = createAtlasStore(buildGraph(packs), { stepMs: 5, hash: true });
    s.openNode('q06');
    expect(location.hash).toBe('#/n/q06');
    const run = s.play(['root', 'q06', 'q06-a']);
    expect(location.hash).toBe('#/n/q06');
    await run;
    history.replaceState(null, '', location.pathname);
  });
  it('answers and profile never enter the hash', async () => {
    const s = createAtlasStore(buildGraph(packs), { stepMs: 0, hash: true });
    s.openPlaybook('analyse-a-survey');
    s.setProfile(profile, 'secret.csv', { scale: 'numbers' });
    s.answer('group-size', '30-plus');
    expect(location.hash).toBe('#/p/analyse-a-survey');
    s.openMethod('q06-m'); s.setTab('try');
    expect(location.hash).toBe('#/p/analyse-a-survey/m/q06-m/try');
    s.openPlaybook(null);
    expect(location.hash).toBe('#/p');
    history.replaceState(null, '', location.pathname);
  });
  it('initFromHash handles #/p, #/p/<pb> and #/p/<pb>/m/<id>/<tab>', async () => {
    const s = mk();
    await s.initFromHash('#/p');
    expect(s.getState()).toMatchObject({ mode: 'business', playbookId: null, drawerMethodId: null });
    await s.initFromHash('#/p/analyse-a-survey');
    expect(s.getState()).toMatchObject({ mode: 'business', playbookId: 'analyse-a-survey', drawerMethodId: null });
    await s.initFromHash('#/p/analyse-a-survey/m/q06-m/use');
    expect(s.getState()).toMatchObject({ mode: 'business', playbookId: 'analyse-a-survey', drawerMethodId: 'q06-m', drawerTab: 'use' });
    await s.initFromHash('#/m/q03-m');
    expect(s.getState()).toMatchObject({ mode: 'question', playbookId: null, drawerMethodId: 'q03-m' });
  });
});
