import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { eventById, hotspotById } from './data/fixture';
import { t } from './i18n';
import { formatTime } from './data/format';
import { Viewer } from './scene/Viewer';
import { startLoop } from './sim/frame';
import { appStore, useApp } from './store';
import { CameraControls } from './ui/CameraControls';
import { CheckpointList } from './ui/CheckpointList';
import { Drawer, closeInspector } from './ui/Drawer';
import { FallbackMap } from './ui/FallbackMap';
import { Header, StatusHud } from './ui/Header';
import { Spotlight } from './ui/Spotlight';
import { StageBar } from './ui/StageBar';
import { Walkthrough, markWalkDone, walkDone } from './ui/Walkthrough';
import { LearnPanel } from './ui/LearnPanel';
import { MiniMap } from './ui/MiniMap';
import { TracePanel } from './ui/TracePanel';

export function App() {
  const webgl = useApp((s) => s.webgl);
  const walking = useApp((s) => !!s.walk);
  const root = useRef<HTMLDivElement>(null);
  const [announce, setAnnounce] = useState('');

  // One clock for everything; the renderer draws after each tick.
  useEffect(() => startLoop((dt) => appStore.getState().tick(dt)), []);

  // The tab title follows the language too.
  const lang = useApp((s) => s.lang);
  useEffect(() => {
    document.title = t('GrowPLUS+ batch journey (simulated demo)');
  }, [lang]);

  // First visit: show the coach and hold the journey until the viewer starts it.
  useEffect(() => {
    if (walkDone()) return;
    appStore.getState().startWalk(0); // waits on its first frame when the viewer prefers reduced motion
    const unsub = appStore.subscribe((s, prev) => {
      if (prev.walk && !s.walk) {
        markWalkDone();
        unsub();
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => appStore.getState().setReducedMotion(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const s = appStore.getState();
      s.stopCamera();
      // Escape pauses the walkthrough; it never ends it, so a stray key cannot lose the tour. When it is already
      // paused, Escape moves focus to ✕, so closing is one Enter away.
      if (s.walk) {
        if (s.walk.playing) s.setWalk({ step: s.walk.step, playing: false });
        else document.getElementById('walk-close')?.focus();
      }
      else if (s.learn) s.openLearn(null);
      else if (s.trace) {
        s.endTrace();
        document.getElementById('trace-toggle')?.focus();
      }
      else if (s.drawerOpen) closeInspector();
      else if (s.listOpen) s.toggleList(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // New records are announced politely for screen-reader users.
  useEffect(
    () =>
      appStore.subscribe((s, prev) => {
        if (s.fresh.seq === prev.fresh.seq || !s.fresh.ids.length) return;
        const e = eventById(s.fresh.ids[s.fresh.ids.length - 1]);
        if (e) setAnnounce(t('New record at {place}, {time}.', { place: t(hotspotById(e.hotspotId)!.name), time: formatTime(e.recordedAt) }));
      }),
    [],
  );

  // Header and stage-bar heights feed the panels' CSS and the camera insets.
  useLayoutEffect(() => {
    const el = root.current!;
    const measure = () => {
      const h = document.getElementById('app-header')?.offsetHeight ?? 56;
      const b = document.getElementById('stage-bar')?.offsetHeight ?? 64;
      el.style.setProperty('--header-h', `${h}px`);
      el.style.setProperty('--bar-h', `${b}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const id of ['app-header', 'stage-bar']) {
      const n = document.getElementById(id);
      if (n) ro.observe(n);
    }
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={root} className="fixed inset-0 overflow-hidden" data-walk={walking ? '1' : undefined}>
      {webgl !== 'failed' && <Spotlight />}
      <Header />
      <StatusHud />
      <CheckpointList always={webgl === 'failed'} />
      {webgl !== 'failed' && <CameraControls />}
      {webgl !== 'failed' && <MiniMap />}
      <StageBar />
      <Drawer />
      <TracePanel />
      <Walkthrough />
      <LearnPanel />
      {/* The scene comes last in the document so keyboard users meet the controls before the markers; panels stack above it. */}
      {webgl === 'failed' ? <FallbackMap /> : <Viewer />}
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
