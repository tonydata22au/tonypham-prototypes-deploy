import { useSyncExternalStore } from 'react';
import { PACKS } from '@/content';
import { buildGraph, canonicalPath, type AtlasGraph } from '@/lib/tree/graph';
import { parseHash, toHash, type TabId } from '@/lib/route';
import { PLAYBOOKS } from '@/content/playbooks';
import type { Answers } from '@/lib/playbook/recipe';
import type { FileProfile } from '@/lib/precheck/profile';
import { playbackFrames, runPlayback, STEP_MS } from '@/lib/playback';

export type Mode = 'question' | 'business';
/** The store holds the file's profile (counts, shares, and the group names and sizes of the group column) and a short label. Never its rows or other text, and none of it enters the hash. */
export interface AtlasState {
  openPath: string[]; drawerMethodId: string | null; drawerTab: TabId; paletteOpen: boolean; playing: boolean;
  mode: Mode; playbookId: string | null; answers: Answers; detected: string[]; profile: FileProfile | null; datasetLabel: string | null;
}
const PLAYBOOK_IDS = PLAYBOOKS.map((p) => p.id);
export interface StoreOptions { stepMs?: number; hash?: boolean }

const ROOT = ['root'];
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function createAtlasStore(graph: AtlasGraph, opts: StoreOptions = {}) {
  let state: AtlasState = { openPath: ROOT, drawerMethodId: null, drawerTab: 'result', paletteOpen: false, playing: false,
    mode: 'question', playbookId: null, answers: {}, detected: [], profile: null, datasetLabel: null };
  const subs = new Set<() => void>();
  let abort: AbortController | null = null;
  const useHash = opts.hash ?? typeof window !== 'undefined';

  const set = (patch: Partial<AtlasState>) => {
    state = { ...state, ...patch };
    if (useHash && !state.playing) writeHash(); // a playback frame is transient: writing it would blank the hash for the length of the animation
    subs.forEach((f) => f());
  };
  const writeHash = () => {
    const last = state.openPath[state.openPath.length - 1];
    const { drawerMethodId: m, drawerTab: tab, playbookId: pb } = state;
    const next = m ? toHash(pb ? { kind: 'playbook', id: pb, method: m, tab } : { kind: 'method', id: m, tab })
      : pb ? toHash({ kind: 'playbook', id: pb })
      : state.mode === 'business' ? toHash({ kind: 'playbook' })
      : last && last !== 'root' && !last.startsWith('m:') ? toHash({ kind: 'node', id: last }) : '';
    if (next !== location.hash) history.replaceState(null, '', next || location.pathname + location.search);
  };
  const stop = () => { abort?.abort(); abort = null; };

  const goTo = (path: string[]) => { stop(); set({ openPath: path, playing: false }); };
  const openMethod = (methodId: string, path?: string[]) => {
    stop();
    set({ openPath: path ?? (canonicalPath(graph, methodId).length ? canonicalPath(graph, methodId) : state.openPath), drawerMethodId: methodId, drawerTab: 'result', playing: false });
  };
  const openNode = (id: string) => {
    let i = -1;
    const ps = graph.parents.get(id) ?? [];
    state.openPath.forEach((p, k) => { if (ps.includes(p)) i = k; });
    const path = i >= 0 ? [...state.openPath.slice(0, i + 1), id] : canonicalPath(graph, id);
    if (id.startsWith('m:')) return openMethod(id.slice(2), path.length ? path : undefined);
    goTo(path.length ? path : state.openPath);
  };
  const play = async (path: string[]) => {
    stop();
    const ac = (abort = new AbortController());
    set({ playing: true });
    await runPlayback(playbackFrames(path), opts.stepMs ?? (reduced() ? 0 : STEP_MS), (f) => set({ openPath: f }), ac.signal);
    if (abort === ac) { abort = null; set({ playing: false }); }
  };
  const NO_FILE = { answers: {}, detected: [], profile: null, datasetLabel: null };
  const openPlaybook = (id: string | null) => { stop(); set({ mode: 'business', playbookId: id, drawerMethodId: null, drawerTab: 'result', playing: false, ...NO_FILE }); };
  const setMode = (mode: Mode) => { stop(); set(mode === 'question' ? { mode, playbookId: null, drawerMethodId: null, playing: false } : { mode, openPath: ['root'], drawerMethodId: null, playing: false }); };
  const answer = (checkId: string, optionId: string) =>
    set({ answers: { ...state.answers, [checkId]: optionId }, detected: state.detected.filter((d) => d !== checkId) });
  // A new file replaces the old file's auto-picked answers: one it no longer detects goes, so the plan never looks hand-chosen. Hand-set answers stay.
  const setProfile = (profile: FileProfile | null, datasetLabel: string | null, detected: Answers = {}) =>
    set(profile ? { profile, datasetLabel, answers: { ...Object.fromEntries(Object.entries(state.answers).filter(([k]) => !state.detected.includes(k))), ...detected }, detected: Object.keys(detected) } : { profile: null, datasetLabel: null, detected: [] });
  /** Opens whatever a valid location.hash names; an invalid one is ignored. */
  const initFromHash = async (h = typeof location !== 'undefined' ? location.hash : '') => {
    const t = parseHash(h, graph, PLAYBOOK_IDS);
    if (!t) return;
    const id = t.kind === 'playbook' ? t.method : t.id;
    if (!id) return void (t.kind === 'playbook' && (t.id === state.playbookId && state.mode === 'business' ? set({ drawerMethodId: null }) : openPlaybook(t.id ?? null)));
    const path = canonicalPath(graph, id);
    if (!path.length) return;
    // Same method already open: apply the tab first, or playback's hash writes would put the old tab back.
    if (t.kind !== 'node' && t.tab && state.drawerMethodId === id) set({ drawerTab: t.tab });
    await play(path);
    if (t.kind === 'method') set({ drawerMethodId: t.id, drawerTab: t.tab, playbookId: null, mode: 'question' });
    if (t.kind === 'playbook') set({ drawerMethodId: t.method!, drawerTab: t.tab ?? 'result', mode: 'business', ...(t.id === state.playbookId ? {} : { playbookId: t.id ?? null, ...NO_FILE }) });
  };

  return {
    getState: () => state,
    subscribe: (f: () => void) => (subs.add(f), () => void subs.delete(f)),
    openNode, goTo, openMethod, play, initFromHash, openPlaybook, setMode, answer, setProfile,
    closeDrawer: () => set({ drawerMethodId: null }),
    setTab: (t: TabId) => set({ drawerTab: t }),
    setPalette: (open: boolean) => set({ paletteOpen: open }),
  };
}

export type AtlasStore = ReturnType<typeof createAtlasStore>;
export const atlasGraph: AtlasGraph = buildGraph(PACKS);
export const atlas: AtlasStore = createAtlasStore(atlasGraph);

export function useAtlas(store: AtlasStore = atlas) {
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  return { ...state, openNode: store.openNode, goTo: store.goTo, openMethod: store.openMethod, closeDrawer: store.closeDrawer, setTab: store.setTab, setPalette: store.setPalette, play: store.play,
    openPlaybook: store.openPlaybook, setMode: store.setMode, answer: store.answer, setProfile: store.setProfile };
}
