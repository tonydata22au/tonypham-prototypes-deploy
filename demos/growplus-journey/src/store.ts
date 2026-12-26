import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { BATCH_ID, SCHEDULE, SEEDED_EVENT_IDS, eventById, hotspotById } from './data/fixture';
import type { HotspotId, StageId } from './data/types';
import { vehicleStage, type VehicleId } from './data/vehicles';
import { LANG_KEY, applyLang, initialLang, msg, type Lang } from './i18n';
import { WALK } from './scene/walkthrough';
import { applyScan, canScan, canonical, nextStep, release, stepSim, stepTime, type Speed } from './sim/clock';

export type Tab = 'overview' | 'payload' | 'consumer' | 'ai';
export type LearnTab = 'build' | 'risks' | 'role';
/** A full page over the scene. */
export type Page = 'vehicles' | 'checks';

/** The three camera shots around a checkpoint, plus the whole landscape. */
export type Shot = 'all' | 'wide' | 'medium' | 'close';
export const SHOTS: Shot[] = ['all', 'wide', 'medium', 'close'];

/** One-way requests to the camera. `seq` makes a repeated request (Fit All twice) still fire. */
export interface CameraCommand {
  kind: 'fit' | 'stage' | 'hotspot' | 'vehicle' | 'shot' | 'step' | 'stop' | 'trace' | 'restore';
  id?: string;
  shot?: Shot;
  dir?: 1 | -1;
  seq: number;
}

/**
 * Where the batch records come from. `fixture`: the built-in records, saved the moment they happen.
 * `cloud`: the product cloud API; a record shows once the cloud has saved it. `pending`: still asking which.
 */
export type Source = 'pending' | 'fixture' | 'cloud';

/** One sentence of a status message: English text (a translation key) and its placeholder values. */
export type Msg = { en: string; vars?: Record<string, string | number> };

export interface CloudStatus {
  state: 'connecting' | 'local' | 'ok' | 'error';
  message: Msg[];
  /** Batch records that happened but the cloud has not saved yet. */
  unsent: number;
}

/** View state saved when trace mode starts, restored when it ends. */
export type TraceReturn = Pick<AppState, 'selected' | 'vehicle' | 'drawerOpen' | 'tab' | 'activeStage'>;

export interface AppState {
  // Batch history and the one simulation clock.
  simSec: number;
  ambientSec: number;
  speed: Speed;
  /** Events that have happened in the scene: the devices have sent them. */
  emitted: string[];
  /** Events the data source has saved. Every panel, the phone and the pins read this list. */
  released: string[];
  source: Source;
  cloud: CloudStatus;
  fresh: { ids: string[]; seq: number };
  scanCount: number;
  scanMessage: string | null;
  // View state: never changes the history above.
  selected: HotspotId | null;
  vehicle: VehicleId | null;
  /** The side panel is open; it shows `selected` or `vehicle`, never both. */
  drawerOpen: boolean;
  /** Goes up each time something is opened in the side panel, also when it is the same thing again. */
  opened: number;
  /** The checkpoint panel at full height, with its four tabs. */
  full: boolean;
  page: Page | null;
  tab: Tab;
  /** The event the Data record tab shows; null shows the newest one. */
  record: string | null;
  activeStage: StageId | null;
  listOpen: boolean;
  returnFocusId: string | null;
  camera: CameraCommand | null;
  /** Current shot and what it frames; the Viewer keeps these in step with the camera. */
  shot: Shot;
  shotHotspot: HotspotId | null;
  shotVehicle: VehicleId | null;
  shotStage: StageId | null;
  /** The guided walkthrough: which of its six steps is showing and whether it is playing. */
  walk: { step: number; playing: boolean } | null;
  /** Batch time before the walkthrough started, so closing it early puts the batch back. */
  walkReturnSim: number;
  aiLens: boolean;
  learn: LearnTab | null;
  reducedMotion: boolean;
  webgl: 'pending' | 'ok' | 'failed';
  webglError: string | null;
  trace: { batchId: string; back: TraceReturn } | null;
  lang: Lang;

  tick(realDtSec: number): void;
  setSpeed(s: Speed): void;
  nextEvent(): void;
  simulateScan(): boolean;
  replay(): void;
  select(id: HotspotId, returnFocusId?: string): void;
  selectVehicle(id: VehicleId, returnFocusId?: string): void;
  /** Open one event in the Data record tab of its checkpoint. */
  openRecord(eventId: string, returnFocusId?: string): void;
  setRecord(eventId: string): void;
  closeDrawer(): void;
  setFull(full: boolean): void;
  openPage(page: Page | null): void;
  setTab(t: Tab): void;
  goStage(id: StageId): void;
  fitAll(): void;
  resetView(): void;
  setShot(shot: Shot): void;
  stepShot(dir: 1 | -1): void;
  stopCamera(): void;
  toggleList(open?: boolean): void;
  startWalk(step?: number): void;
  setWalk(walk: { step: number; playing: boolean }): void;
  endWalk(): void;
  /** Move the batch clock to `simSec`, recording every event due by then; going back restarts the batch first. */
  seek(simSec: number, ambientDt?: number): void;
  toggleAi(): void;
  openLearn(tab: LearnTab | null): void;
  setWebgl(status: 'ok' | 'failed', error?: string): void;
  setReducedMotion(on: boolean): void;
  /** The data source saved these events. */
  confirm(ids: string[]): void;
  /** Page load: continue from the events the cloud already holds. */
  resume(ids: string[]): void;
  setSource(source: Exclude<Source, 'pending'>, cloud: CloudStatus): void;
  setCloud(cloud: Partial<CloudStatus>): void;
  startTrace(): void;
  endTrace(): void;
  /** Fly the camera to a checkpoint without opening its inspector. */
  look(id: HotspotId): void;
  setLang(lang: Lang): void;
}

/** How much room the side panel takes: only the recall trace and a checkpoint's four tabs need the full height. */
export const panelSize = (s: AppState): 'none' | 'small' | 'full' => (s.trace || (s.drawerOpen && s.selected && s.full) ? 'full' : s.drawerOpen ? 'small' : 'none');

/** Where the chosen vehicle is by now, or the site last chosen. */
const siteNow = (s: AppState): StageId | null => (s.vehicle && s.camera?.kind !== 'stage' ? vehicleStage(s.vehicle, s.simSec) : s.activeStage);
/** The site that the site list and the tracker mark: none while the whole map shows. */
export const stageInView = (s: AppState): StageId | null => (s.shot === 'all' && s.webgl === 'ok' ? null : siteNow(s));

let seq = 0;
const cmd = (c: Omit<CameraCommand, 'seq'>): CameraCommand => ({ ...c, seq: ++seq });

const newlyAdded = (before: string[], after: string[]) => after.filter((id) => !before.includes(id));
const AT_SEC = new Map(SCHEDULE.map((s) => [s.eventId, s.atSec]));

/** New events from the clock. With built-in records they are saved at once; otherwise the cloud sync saves them. */
const emit = (s: AppState, emitted: string[]): Partial<AppState> =>
  s.source === 'fixture' ? { emitted, released: emitted, fresh: { ids: newlyAdded(s.released, emitted), seq: s.fresh.seq + 1 } } : { emitted };

export function makeStore(reducedMotion = false, source: Source = 'fixture', lang: Lang = 'en') {
  return createStore<AppState>()((set, get) => ({
    simSec: 0,
    ambientSec: 0,
    speed: reducedMotion ? 0 : 1,
    emitted: [...SEEDED_EVENT_IDS],
    released: [...SEEDED_EVENT_IDS],
    source,
    cloud: { state: source === 'fixture' ? 'local' : 'connecting', message: [], unsent: 0 },
    fresh: { ids: [...SEEDED_EVENT_IDS], seq: 0 },
    scanCount: 0,
    scanMessage: null,
    selected: null,
    vehicle: null,
    drawerOpen: false,
    opened: 0,
    full: false,
    page: null,
    tab: 'overview',
    record: null,
    activeStage: null,
    listOpen: false,
    returnFocusId: null,
    camera: null,
    shot: 'all',
    shotHotspot: null,
    shotVehicle: null,
    shotStage: null,
    walk: null,
    walkReturnSim: 0,
    aiLens: false,
    learn: null,
    reducedMotion,
    webgl: 'pending',
    webglError: null,
    trace: null,
    lang,

    tick(realDtSec) {
      const s = get();
      if (s.speed === 0) return; // Pause freezes ambient motion and automatic events alike.
      const simSec = stepSim(s.simSec, s.speed, realDtSec);
      const ambientSec = stepTime(s.ambientSec, s.speed, realDtSec);
      const emitted = release(simSec, s.emitted);
      set(emitted === s.emitted ? { simSec, ambientSec } : { simSec, ambientSec, ...emit(s, emitted) });
    },
    setSpeed: (speed) => set({ speed }),
    nextEvent() {
      const s = get();
      const step = nextStep(s.simSec, s.emitted);
      if (step) set({ simSec: step.simSec, ...emit(s, step.released) });
    },
    simulateScan() {
      const s = get();
      if (!canScan(s.released)) {
        set({ scanMessage: msg('The carton is not at the store yet, so there is nothing to scan.') });
        return false;
      }
      const emitted = applyScan(s.emitted);
      const ids = newlyAdded(s.emitted, emitted);
      set({
        scanCount: s.scanCount + 1,
        scanMessage: !ids.length ? msg('Scan repeated: same record, no new event.') : s.source === 'fixture' ? msg('Scan recorded.') : msg('Scan sent to the product cloud.'),
        // The story moves on to the scan, so the carton, the tracker and the records agree.
        ...(ids.length ? { simSec: Math.max(s.simSec, ...ids.map((id) => AT_SEC.get(id)!)), ...emit(s, emitted) } : {}),
      });
      return true;
    },
    replay() {
      const s = get();
      set({
        simSec: 0,
        emitted: [...SEEDED_EVENT_IDS],
        released: [...SEEDED_EVENT_IDS],
        fresh: { ids: [...SEEDED_EVENT_IDS], seq: s.fresh.seq + 1 },
        scanCount: 0,
        scanMessage: null,
        speed: s.reducedMotion ? 0 : 1,
      });
    },
    select(id, returnFocusId) {
      if (get().walk) return; // the walkthrough steers; checkpoints open once it ends
      set({
        selected: id,
        vehicle: null,
        drawerOpen: true,
        opened: get().opened + 1,
        full: get().full || get().aiLens, // the AI idea is in a tab, and only the full panel has tabs
        page: null,
        tab: get().aiLens ? 'ai' : get().tab === 'ai' ? 'overview' : get().tab,
        record: null,
        activeStage: hotspotById(id)!.stageId,
        returnFocusId: returnFocusId ?? get().returnFocusId,
        scanMessage: null,
        trace: null, // picking a checkpoint leaves trace mode
        listOpen: false, // the Explore list is a menu: picking closes it
        camera: cmd({ kind: 'hotspot', id }),
      });
    },
    selectVehicle(id, returnFocusId) {
      if (get().walk) return;
      set({
        selected: null,
        vehicle: id,
        drawerOpen: true,
        opened: get().opened + 1,
        page: null,
        activeStage: vehicleStage(id, get().simSec),
        returnFocusId: returnFocusId ?? get().returnFocusId,
        scanMessage: null,
        trace: null,
        listOpen: false,
        camera: cmd({ kind: 'vehicle', id }),
      });
    },
    openRecord(eventId, returnFocusId) {
      if (get().walk) return;
      get().select(eventById(eventId)!.hotspotId, returnFocusId);
      set({ tab: 'payload', full: true, record: eventId });
    },
    setRecord: (record) => set({ record }),
    closeDrawer: () => set({ activeStage: siteNow(get()), drawerOpen: false, selected: null, vehicle: null }),
    setFull: (full) => set({ full }),
    openPage: (page) => set({ page, listOpen: false }),
    setTab: (tab) => set({ tab }),
    goStage(id) {
      const s = get();
      // A panel from another stage would contradict the batch tracker, so it closes.
      const shown = s.selected ? hotspotById(s.selected)!.stageId : s.vehicle && vehicleStage(s.vehicle, s.simSec);
      set({ activeStage: id, page: null, ...(shown && shown !== id ? { selected: null, vehicle: null, drawerOpen: false } : {}), camera: cmd({ kind: 'stage', id }) });
    },
    fitAll: () => set({ camera: cmd({ kind: 'fit' }) }),
    resetView: () =>
      set({
        selected: null,
        vehicle: null,
        drawerOpen: false,
        full: false,
        page: null,
        activeStage: null,
        tab: 'overview',
        listOpen: false,
        scanMessage: null,
        trace: null,
        aiLens: false,
        camera: cmd({ kind: 'fit' }),
      }),
    setShot: (shot) => set({ camera: cmd({ kind: 'shot', shot }) }),
    stepShot: (dir) => set({ camera: cmd({ kind: 'step', dir }) }),
    stopCamera: () => set({ camera: cmd({ kind: 'stop' }) }),
    toggleList: (open) => set({ listOpen: open ?? !get().listOpen, page: null }),
    startWalk(step = 0) {
      const s = get();
      s.endTrace();
      // With reduced motion the walkthrough waits on its first frame; the viewer steps through it.
      set({
        walk: { step, playing: !s.reducedMotion },
        walkReturnSim: s.walk ? s.walkReturnSim : s.simSec,
        speed: 0,
        selected: null,
        vehicle: null,
        drawerOpen: false,
        page: null,
        listOpen: false,
        learn: null,
      });
      get().seek(WALK[step].from);
    },
    setWalk: (walk) => set({ walk }),
    endWalk() {
      const s = get();
      if (!s.walk) return;
      set({ walk: null, speed: s.reducedMotion ? 0 : 1 }); // the Viewer fits the landscape once the panels are back
      // Closed early: put the batch back where it was before the walkthrough rewound it.
      if (s.simSec < s.walkReturnSim) get().seek(s.walkReturnSim);
    },
    seek(simSec, ambientDt = 0) {
      const s = get();
      const back = simSec < s.simSec;
      const base = back ? { ...s, emitted: [...SEEDED_EVENT_IDS], released: [...SEEDED_EVENT_IDS] } : s;
      const emitted = release(simSec, base.emitted);
      set({
        simSec,
        ambientSec: s.ambientSec + ambientDt,
        ...(back ? { emitted: base.emitted, released: base.released, scanCount: 0, scanMessage: null } : {}),
        ...(emitted === base.emitted ? {} : emit(base, emitted)),
      });
    },
    toggleAi() {
      const { aiLens, selected, full } = get();
      set({ aiLens: !aiLens, page: null, ...(selected ? { tab: aiLens ? 'overview' : 'ai', full: full || !aiLens } : {}) });
    },
    openLearn: (learn) => set({ learn }),
    setWebgl: (webgl, error) => set({ webgl, webglError: error ?? null }),
    setReducedMotion: (on) => set({ reducedMotion: on, ...(on ? { speed: 0 as Speed } : {}) }),
    confirm(ids) {
      const s = get();
      // A late answer for an event the viewer has since replayed away is ignored.
      const released = canonical([...s.released, ...ids.filter((id) => s.emitted.includes(id))]);
      const added = newlyAdded(s.released, released);
      if (added.length) set({ released, fresh: { ids: added, seq: s.fresh.seq + 1 } });
    },
    resume(ids) {
      const s = get();
      const known = canonical(ids);
      // During the walkthrough the clock replays from the start; its events reach the cloud as retries.
      if (!known.length || s.walk) return;
      set({
        emitted: canonical([...s.emitted, ...known]),
        released: canonical([...s.released, ...known]),
        simSec: Math.max(s.simSec, ...known.map((id) => AT_SEC.get(id)!)),
      });
    },
    setSource(source, cloud) {
      const s = get();
      set({ source, cloud, ...(source === 'fixture' ? { released: s.emitted, fresh: { ids: newlyAdded(s.released, s.emitted), seq: s.fresh.seq + 1 } } : {}) });
    },
    setCloud: (cloud) => set({ cloud: { ...get().cloud, ...cloud } }),
    startTrace() {
      const s = get();
      if (s.trace) return;
      set({
        trace: { batchId: BATCH_ID, back: { selected: s.selected, vehicle: s.vehicle, drawerOpen: s.drawerOpen, tab: s.tab, activeStage: s.activeStage } },
        selected: null,
        vehicle: null,
        activeStage: null,
        drawerOpen: false,
        page: null,
        listOpen: false,
        camera: cmd({ kind: 'trace' }),
      });
    },
    endTrace() {
      const t = get().trace;
      if (t) set({ trace: null, ...t.back, camera: cmd({ kind: 'restore' }) });
    },
    look: (id) => set({ activeStage: hotspotById(id)!.stageId, camera: cmd({ kind: 'hotspot', id }) }),
    setLang(lang) {
      try {
        localStorage.setItem(LANG_KEY, lang);
      } catch {
        // Blocked storage: the choice lasts until the page closes.
      }
      applyLang(lang);
      set({ lang });
    },
  }));
}

const initialReducedMotion =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The app asks the product cloud before saving anything (see cloud.ts); tests default to built-in records.
const startLang = initialLang();
applyLang(startLang);
export const appStore = makeStore(initialReducedMotion, 'pending', startLang);
export const useApp = <T,>(selector: (s: AppState) => T) => useStore(appStore, selector);
