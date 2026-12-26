import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { eventById, hotspotById } from './data/fixture';
import { t } from './i18n';
import { formatTime } from './data/format';
import { Viewer } from './scene/Viewer';
import { startLoop } from './sim/frame';
import { appStore, useApp } from './store';
import { CameraControls } from './ui/CameraControls';
import { CheckpointList } from './ui/CheckpointList';
import { Drawer } from './ui/Drawer';
import { FallbackMap } from './ui/FallbackMap';
import { closeList, closePage, closeTrace } from './ui/focus';
import { Header } from './ui/Header';
import { IconDock } from './ui/IconDock';
import { KpiStrip } from './ui/KpiStrip';
import { LearnPanel } from './ui/LearnPanel';
import { MiniMap } from './ui/MiniMap';
import { PageView } from './ui/Pages';
import { closeInspector } from './ui/PanelHead';
import { SideTable } from './ui/SideTable';
import { EDGE, isPhone } from './ui/sizes';
import { StageBar } from './ui/StageBar';
import { TracePanel } from './ui/TracePanel';
import { useViewport } from './ui/useViewport';
import { Walkthrough, markWalkDone, walkDone } from './ui/Walkthrough';

export function App() {
  const webgl = useApp((s) => s.webgl);
  const walking = useApp((s) => !!s.walk);
  const page = useApp((s) => !!s.page);
  const { w, h } = useViewport();
  const phone = isPhone(w, h);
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
      if (e.key !== 'Escape' || document.querySelector(':popover-open')) return; // the browser closes the phone menu itself
      const s = appStore.getState();
      s.stopCamera();
      // Escape pauses the walkthrough; it never ends it, so a stray key cannot lose the tour. When it is already
      // paused, Escape moves focus to ✕, so closing is one Enter away.
      if (s.walk) {
        if (s.walk.playing) s.setWalk({ step: s.walk.step, playing: false });
        else document.getElementById('walk-close')?.focus();
      }
      else if (s.learn) s.openLearn(null);
      else if (s.page) closePage();
      else if (s.listOpen) closeList(); // it lies on top of the side panel
      else if (s.trace) closeTrace();
      else if (s.drawerOpen) closeInspector();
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

  // The heights of the bars place every other panel, and the camera reads them too.
  useLayoutEffect(() => {
    const el = root.current!;
    const bars = ['app-header', 'kpi-strip', 'stage-bar'].map((id) => document.getElementById(id));
    const measure = () => {
      const [header, kpis, bar] = bars.map((n) => n?.offsetHeight ?? 0);
      el.style.setProperty('--header-h', `${header}px`);
      el.style.setProperty('--kpi-h', `${kpis}px`);
      el.style.setProperty('--bar-h', `${bar}px`);
      el.style.setProperty('--bar-top', `${bar + (phone ? 0 : EDGE)}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const n of bars) if (n) ro.observe(n);
    return () => ro.disconnect();
  }, [phone]);

  return (
    <div ref={root} className="fixed inset-0 overflow-hidden" data-walk={walking ? '1' : undefined} data-page={page ? '1' : undefined}>
      <Header />
      <KpiStrip />
      {!phone && <IconDock />}
      <CheckpointList always={webgl === 'failed' && !phone && !page} />
      <StageBar />
      <SideTable />
      {webgl !== 'failed' && <CameraControls />}
      {webgl !== 'failed' && <MiniMap />}
      <Drawer />
      <TracePanel />
      <PageView />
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
