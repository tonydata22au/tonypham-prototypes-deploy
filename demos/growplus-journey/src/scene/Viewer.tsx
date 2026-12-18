import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { BATCH_ID, HOTSPOTS, STAGES, eventById, hotspotById } from '../data/fixture';
import type { HotspotId, StageId } from '../data/types';
import { hotspotRecorded, recordedEvents } from '../data/twin';
import { getLang, t as tr } from '../i18n';
import { onFrame } from '../sim/frame';
import { useT } from '../ui/useT';
import { SHOTS, appStore, useApp, type Shot } from '../store';
import { CONTROLS_WIDTH, GAP, drawerBox } from '../ui/sizes';
import { MAP_BOX } from '../ui/MiniMap';
import {
  boundsOf,
  cameraPosition,
  clampView,
  DIR,
  easeInOutCubic,
  fitView,
  focusView,
  groundRect,
  lerpView,
  panByPixels,
  toViewPlane,
  usable,
  zoomToFit,
  type Insets,
  type V3,
  type View,
  type Viewport,
  type ZoomLimits,
} from './camera';
import { CLOSE_SPAN, MEDIUM_SPAN, PART_NAMES, SITES, TRACE_LEGS, traceLegs, worldCorners } from './layout';
import { CALLOUT_GAP, attachPoint, placeCallout, type Rect, type Side } from './callout';
import { WALK, keysAround, type WalkKey } from './walkthrough';
import { buildWorld } from './world';

const TRANSITION_MS = 850;
const MAX_PARTS = 4;

declare global {
  interface Window {
    __growplus?: { renderer: string; view: () => View; fitZoom: () => number };
  }
}

const stageOf = (id: HotspotId) => hotspotById(id)!.stageId;

/** A milk-drop glyph: the marker icon, original artwork. */
function Drop() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 2.5c3.6 4.6 6.5 8.4 6.5 12A6.5 6.5 0 0 1 5.5 14.5c0-3.6 2.9-7.4 6.5-12z" fill="currentColor" />
    </svg>
  );
}

export function Viewer() {
  const host = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const uplinkRef = useRef<HTMLDivElement>(null);
  const released = useApp((s) => s.released);
  const selected = useApp((s) => s.selected);
  const aiLens = useApp((s) => s.aiLens);
  const tracing = useApp((s) => !!s.trace);
  const walking = useApp((s) => !!s.walk);
  const t = useT();
  const inTrace = tracing ? new Set(recordedEvents(released).filter((e) => e.batchId === BATCH_ID).map((e) => e.hotspotId)) : null;

  useEffect(() => {
    const el = host.current!;
    const pinLayer = layer.current!;
    const uplinkLayer = uplinkRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      if (new URLSearchParams(location.search).get('webgl') === 'fail') throw new Error('WebGL was switched off for this test (?webgl=fail).');
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (err) {
      appStore.getState().setWebgl('failed', err instanceof Error ? err.message : String(err));
      return;
    }
    appStore.getState().setWebgl('ok');
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const canvas = renderer.domElement;
    canvas.className = 'block h-full w-full touch-none outline-none';
    canvas.setAttribute('aria-hidden', 'true');
    el.prepend(canvas);

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));

    const world = buildWorld(renderer);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
    camera.up.set(0, 1, 0);
    const bounds = boundsOf(worldCorners());
    const tmpV = new THREE.Vector3();

    // ---------- Viewport and framing ----------
    const viewport = (): Viewport => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      const s = appStore.getState();
      // A panel hidden by the walkthrough has no size; count it at its usual size so zoom limits stay right.
      const shown = (id: string) => {
        const n = document.getElementById(id);
        return n && n.offsetHeight > 0 ? n.getBoundingClientRect() : undefined;
      };
      const header = shown('app-header');
      const bar = shown('stage-bar');
      // Phones keep their small controls low on the right, clear of the map, so the map can use the full width.
      const insets: Insets = { top: (header?.bottom ?? 64) + GAP, right: W < 640 ? 24 : CONTROLS_WIDTH, bottom: H - (bar?.top ?? H - 84) + GAP, left: GAP };
      if (s.drawerOpen || s.trace) {
        const d = drawerBox(W, H);
        if (d.side === 'left') insets.left = d.width + GAP;
        else insets.bottom += d.height;
      }
      return { width: W, height: H, insets };
    };
    const noPanels = (): Viewport => {
      const vp = viewport();
      return { ...vp, insets: { ...vp.insets, right: vp.width < 640 ? 24 : CONTROLS_WIDTH, left: GAP } };
    };
    let fitZoom = 1;
    let limits: ZoomLimits = { min: 0.1, max: 1000 };
    let view: View = fitView(bounds, viewport());
    let anim: { from: View; to: View; start: number } | null = null;
    let panned = false; // the viewer dragged since the last shot, so "what to frame next" follows their view
    let follow = false;
    /** The framing before trace mode, so leaving it returns the viewer to where they were. */
    let beforeTrace: { view: View; shot: Shot; h: HotspotId | null; stage: StageId | null; panned: boolean } | null = null;

    const setSize = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      renderer.setSize(W, H, false);
      Object.assign(camera, { left: -W / 2, right: W / 2, top: H / 2, bottom: -H / 2 });
      fitZoom = fitView(bounds, noPanels()).zoom;
      // No free zoom: these limits only bound the shots, which go from the whole landscape to a carton.
      limits = { min: fitZoom * 0.7, max: fitZoom * 120 };
    };
    setSize();
    view = fitView(bounds, viewport());

    const clampZ = (z: number) => Math.min(limits.max, Math.max(limits.min, z));
    const stageView = (id: StageId, vp: Viewport): View => {
      const s = SITES[id];
      const [cx, , cz] = s.center;
      const pts: V3[] = [];
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) for (const y of [0, Math.min(s.height, 8)]) pts.push([cx + dx * s.half[0], y, cz + dz * s.half[1]]);
      const v = fitView(boundsOf(pts), vp, 0.1);
      return { ...v, zoom: clampZ(v.zoom) };
    };
    /** The camera view for a shot: all = landscape, wide = the stage, medium = machine and surroundings, close = its named parts. */
    const frameFor = (shot: Shot, h: HotspotId | null, stage: StageId | null, vp: Viewport): View => {
      if (shot === 'all' || (!h && !stage)) return fitView(bounds, vp);
      if (shot === 'wide' || !h) return stageView(stage ?? stageOf(h!), vp);
      const p = world.anchor(h, new THREE.Vector3());
      if (shot === 'medium') {
        const span = MEDIUM_SPAN[h];
        return focusView(toViewPlane([p.x, p.y * 0.55, p.z]), clampZ(zoomToFit(span, span * 0.7, vp, 0.06)), vp);
      }
      const pts: V3[] = [];
      for (let i = 0; i < PART_NAMES[h].length; i++) {
        const q = world.part(h, i, tmpV);
        if (q) pts.push([q.x, q.y, q.z]);
      }
      const b = boundsOf(pts.length ? pts : [[p.x, p.y, p.z]]);
      const span = CLOSE_SPAN[h];
      const w = Math.max(b.maxX - b.minX + span * 0.45, span);
      const hh = Math.max(b.maxY - b.minY + span * 0.3, span * 0.7);
      // Labels sit to the right of their dots, so frame a little right of the parts' centre.
      return focusView({ x: (b.minX + b.maxX) / 2 + span * 0.08, y: (b.minY + b.maxY) / 2 }, clampZ(zoomToFit(w, hh, vp, 0.08)), vp);
    };
    // ---------- Walkthrough: the camera follows the shot list in walkthrough.ts ----------
    // Frame the action above the walkthrough controls. Tablets and desktops leave room beside the target for the
    // caption bubble (on the side the shot asks for); phones keep the caption card at the bottom.
    const walkVp = (side: Side = 'right'): Viewport => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      const cap = document.getElementById('walk-caption');
      const bar = document.getElementById('walk-bar')?.getBoundingClientRect();
      const insets: Insets = { top: 16, right: 16, bottom: bar && bar.height > 0 ? H - bar.top + 4 : 96, left: 16 };
      if (cap?.dataset.float === '1') {
        if (side === 'left' || side === 'right') insets[side] = cap.offsetWidth + CALLOUT_GAP + 16;
        else if (side === 'above') insets.top = cap.offsetHeight + CALLOUT_GAP + 16;
        else insets.bottom += cap.offsetHeight + CALLOUT_GAP;
      }
      return { width: W, height: H, insets };
    };
    /**
     * The shot showing at batch time `sim`: the latest key. The camera holds it until the next key's time, when
     * the caption changes too, and then glides to the next shot; so the caption never describes a part the
     * camera has left.
     */
    const walkKeyNow = (step: number, sim: number) => keysAround(WALK[step], sim).a;
    const walkTmp = new THREE.Vector3();
    const keyView = (k: WalkKey, sim: number, vp: Viewport): View => {
      const t = k.target;
      const p = 'batch' in t ? world.batchMarker(sim, walkTmp) : (t.part !== undefined && world.part(t.hotspot, t.part, walkTmp)) || world.anchor(t.hotspot, walkTmp);
      return focusView(toViewPlane([p.x, p.y, p.z]), clampZ(zoomToFit(k.span, k.span * 0.62, vp, 0.04)), vp);
    };
    const walkView = (step: number, sim: number): View => {
      const k = walkKeyNow(step, sim);
      return keyView(k, sim, walkVp(k.side));
    };

    const goTo = (to: View, instant = false) => {
      if (instant || appStore.getState().reducedMotion) {
        view = to;
        anim = null;
      } else anim = { from: { ...view }, to, start: performance.now() };
    };
    const goShot = (shot: Shot, h: HotspotId | null, stage: StageId | null, instant = false) => {
      appStore.setState({ shot, shotHotspot: h, shotStage: stage });
      panned = false;
      follow = h === 'delivery-van' && (shot === 'medium' || shot === 'close');
      goTo(frameFor(shot, h, stage, viewport()), instant);
    };
    const reframe = (instant: boolean) => {
      const s = appStore.getState();
      goTo(frameFor(s.shot, s.shotHotspot, s.shotStage, viewport()), instant);
    };
    /** The checkpoint closest to the middle of the free area, optionally within one stage. */
    const nearestHotspot = (stage: StageId | null): HotspotId => {
      const vp = viewport();
      const u = usable(vp);
      let best: HotspotId = HOTSPOTS[0].id;
      let bestD = Infinity;
      for (const h of HOTSPOTS) {
        if (stage && h.stageId !== stage) continue;
        const q = world.anchor(h.id, tmpV).project(camera);
        const d = Math.hypot(((q.x + 1) / 2) * vp.width - u.cx, ((1 - q.y) / 2) * vp.height - u.cy);
        if (d < bestD) {
          bestD = d;
          best = h.id;
        }
      }
      return best;
    };
    /** What a shot should frame: the open checkpoint first, then the last target, then whatever is in the middle of the view. */
    const resolve = (shot: Shot): [HotspotId | null, StageId | null] => {
      if (shot === 'all') return [null, null];
      const s = appStore.getState();
      const keepStage = !panned && s.shotStage ? s.shotStage : null;
      const h = s.selected ?? (!panned ? s.shotHotspot : null) ?? nearestHotspot(keepStage);
      const stage = shot === 'wide' && !s.selected && keepStage ? keepStage : stageOf(h);
      return [h, stage];
    };

    const unsubCam = appStore.subscribe((s, prev) => {
      if (s.camera && s.camera !== prev.camera) {
        const c = s.camera;
        if (c.kind === 'stop') anim = null;
        else if (c.kind === 'fit') goShot('all', null, null);
        else if (c.kind === 'trace') {
          beforeTrace = { view: { ...(anim ? anim.to : view) }, shot: s.shot, h: s.shotHotspot, stage: s.shotStage, panned };
          goShot('all', null, null);
        } else if (c.kind === 'restore' && beforeTrace) {
          const b = beforeTrace;
          beforeTrace = null;
          appStore.setState({ shot: b.shot, shotHotspot: b.h, shotStage: b.stage });
          follow = b.h === 'delivery-van' && (b.shot === 'medium' || b.shot === 'close');
          // A view the viewer dragged to comes back as it was; a shot is re-framed for today's panels and size.
          goTo(b.panned ? b.view : frameFor(b.shot, b.h, b.stage, viewport()));
          panned = b.panned;
        }
        else if (c.kind === 'stage') goShot('wide', null, c.id as StageId);
        else if (c.kind === 'hotspot') goShot('medium', c.id as HotspotId, stageOf(c.id as HotspotId));
        else if (c.kind === 'shot' && c.shot) goShot(c.shot, ...resolve(c.shot));
        else if (c.kind === 'step' && c.dir) {
          const i = Math.min(SHOTS.length - 1, Math.max(0, SHOTS.indexOf(s.shot) + c.dir));
          if (SHOTS[i] !== s.shot || panned) goShot(SHOTS[i], ...resolve(SHOTS[i]));
        }
      }
      // The drawer or list opening changes the free area: keep the framed subject beside it.
      if ((s.drawerOpen !== prev.drawerOpen || s.listOpen !== prev.listOpen) && s.camera === prev.camera && s.shot !== 'all') reframe(false);
      // The ring marks the selection at Wide and Medium wide; in a close-up the part labels do that job.
      if (s.selected !== prev.selected || s.shot !== prev.shot) world.select(s.shot === 'close' ? null : s.selected);
      if (s.trace !== prev.trace || (s.trace && s.released !== prev.released)) world.setTrace(s.trace ? traceLegs(s.released) : null);
      if (s.lang !== prev.lang) world.relabel();
      // Leaving the walkthrough: wait one frame for the header and stage bar to return, then fit the landscape.
      if (prev.walk && !s.walk)
        requestAnimationFrame(() => {
          setSize();
          goShot('all', null, null);
        });
      if (s.fresh.seq !== prev.fresh.seq && !s.reducedMotion) {
        for (const id of s.fresh.ids) {
          const e = eventById(id);
          if (!e) continue;
          world.pulse(e.hotspotId);
          if (s.walk) addUplink(e.hotspotId);
          const pin = document.getElementById(`pin-${e.hotspotId}`);
          if (pin) {
            pin.classList.remove('pulse');
            void pin.offsetWidth;
            pin.classList.add('pulse');
          }
        }
      }
    });

    const ro = new ResizeObserver(() => {
      setSize();
      const s = appStore.getState();
      if (s.shot !== 'all' || !panned) reframe(true);
      else view = clampView(view, bounds, limits);
    });
    ro.observe(el);

    // ---------- Pointer: drag to pan; wheel, pinch and +/− step between shots; tap to pick ----------
    const pointers = new Map<number, { x: number; y: number }>();
    let down: { x: number; y: number; t: number; moved: boolean } | null = null;
    let pinchBase: number | null = null;
    let wheelAcc = 0;
    let wheelLast = 0;
    let wheelLock = 0;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      down = pointers.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: false } : null;
      pinchBase = null;
    };
    const onMove = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 1 && down) {
        if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return;
        if (!down.moved) {
          anim = null;
          follow = false;
        }
        down.moved = true;
        panned = true;
        view = clampView(panByPixels(view, dx, dy), bounds, limits);
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchBase === null) pinchBase = dist;
        else if (dist / pinchBase > 1.3 || dist / pinchBase < 0.77) {
          appStore.getState().stepShot(dist > pinchBase ? 1 : -1);
          pinchBase = dist;
        }
      }
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (down && !down.moved && performance.now() - down.t < 700) pick(e.clientX, e.clientY);
      down = null;
      if (pointers.size < 2) pinchBase = null;
    };
    const pick = (cx: number, cy: number) => {
      if (appStore.getState().walk) return; // the walkthrough steers; taps do not open the inspector
      const rect = canvas.getBoundingClientRect();
      ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      for (const hit of raycaster.intersectObjects(world.pickables, true)) {
        let o: THREE.Object3D | null = hit.object;
        while (o && !o.userData.hotspotId) o = o.parent;
        if (o) {
          const id = o.userData.hotspotId as HotspotId;
          appStore.getState().select(id, `pin-${id}`);
          return;
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (now - wheelLast > 300) wheelAcc = 0;
      wheelLast = now;
      if (now < wheelLock) return;
      wheelAcc += e.deltaY;
      if (Math.abs(wheelAcc) >= 60) {
        appStore.getState().stepShot(wheelAcc < 0 ? 1 : -1);
        wheelAcc = 0;
        wheelLock = now + 550;
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // ---------- Frame: animate world, move camera, project pins, render ----------
    const pinEls = new Map<string, HTMLElement>();
    pinLayer.querySelectorAll<HTMLElement>('[data-pin]').forEach((p) => pinEls.set(p.dataset.pin!, p));
    const tmp = new THREE.Vector3();
    const releasedSet = { ids: [] as string[], set: new Set<string>() };
    let lastAmbient = appStore.getState().ambientSec;
    let partsFor: string | null = null;
    // Walkthrough uplinks: when a record is saved, a blue line rises from the machine to a cloud.
    const uplinks: Array<{ id: HotspotId; t0: number; node: HTMLElement }> = [];
    const UPLINK_MS = 3000;
    function addUplink(id: HotspotId) {
      const node = document.createElement('div');
      node.className = 'uplink';
      node.setAttribute('aria-hidden', 'true');
      node.innerHTML =
        '<span class="uplink-line"></span><span class="uplink-node" style="top:30%"></span><span class="uplink-node" style="top:62%"></span>' +
        '<span class="uplink-dot"></span><svg class="uplink-cloud" viewBox="0 0 64 44"><path d="M17 40a12 12 0 0 1-1-24A16 16 0 0 1 47 15a12.5 12.5 0 0 1-1 25z"/></svg>';
      uplinkLayer.appendChild(node);
      uplinks.push({ id, t0: performance.now(), node });
    }
    window.__growplus = { renderer: rendererName, view: () => ({ ...view }), fitZoom: () => fitZoom };

    const project = (p: THREE.Vector3, W: number, H: number) => {
      tmp.copy(p).project(camera);
      return { x: ((tmp.x + 1) / 2) * W, y: ((1 - tmp.y) / 2) * H };
    };

    let miniView = document.getElementById('minimap-view');
    let routeShown = 'off';
    let miniKey = '';
    let calloutSide: Side | null = null;
    let calloutFor = '';
    let calloutDot: { x: number; y: number } | null = null;
    let calloutAt: { x: number; y: number } | null = null;
    const calloutTmp = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const stopFrame = onFrame((dt, now) => {
      const s = appStore.getState();
      if (releasedSet.ids !== s.released) {
        releasedSet.ids = s.released;
        releasedSet.set = new Set(s.released);
      }
      world.update(s.ambientSec, s.simSec, releasedSet.set, s.speed === 0 ? Math.min(dt, 0.1) : Math.max(0, s.ambientSec - lastAmbient));
      lastAmbient = s.ambientSec;

      // Walkthrough road: drawn only while the camera rides with a vehicle on a transport step.
      const step = s.walk ? WALK[s.walk.step] : null;
      const routeKey = !s.walk ? 'off' : step!.route && 'batch' in keysAround(step!, s.simSec).a.target ? `r${s.walk.step}` : 'none';
      if (routeKey !== routeShown) {
        routeShown = routeKey;
        if (routeKey.startsWith('r')) world.setTrace(TRACE_LEGS.filter((l) => step!.route!.includes(l.eventId)).map((l) => l.path), false);
        else world.setTrace(s.trace ? traceLegs(s.released) : null);
      }
      if (s.walk) {
        // Ease toward the scripted shot, so cuts between steps and moving targets stay smooth.
        const target = walkView(s.walk.step, s.simSec);
        view = s.reducedMotion ? target : lerpView(view, target, 1 - Math.exp(-dt * 3.2));
        anim = null;
        follow = false;
      } else if (anim) {
        const t = Math.min(1, (now - anim.start) / TRANSITION_MS);
        view = lerpView(anim.from, anim.to, easeInOutCubic(t));
        if (t >= 1) anim = null;
      } else if (follow && s.shotHotspot === 'delivery-van') {
        const target = frameFor(s.shot, 'delivery-van', s.shotStage, viewport());
        view = lerpView(view, { ...target, zoom: view.zoom }, 0.08);
      }
      const [px, py, pz] = cameraPosition(view);
      camera.position.set(px, py, pz);
      camera.lookAt(px - DIR[0], py - DIR[1], pz - DIR[2]);
      camera.zoom = view.zoom;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.render(world.scene, camera);

      // Mini-map: the patch of ground the canvas shows, updated during drags and guided moves alike.
      const g = groundRect(view, { width: el.clientWidth, height: el.clientHeight, insets: { top: 0, right: 0, bottom: 0, left: 0 } });
      // Clamp to the map, so at Fit All the box frames the whole map instead of running off its edges.
      const u0 = Math.max(MAP_BOX.minU, g.minU);
      const u1 = Math.max(u0, Math.min(MAP_BOX.maxU, g.maxU));
      const w0 = Math.max(MAP_BOX.minW, g.minW);
      const w1 = Math.max(w0, Math.min(MAP_BOX.maxW, g.maxW));
      const key = `${u0.toFixed(2)} ${w0.toFixed(2)} ${(u1 - u0).toFixed(2)} ${(w1 - w0).toFixed(2)}`;
      if (miniView && !miniView.isConnected) miniView = document.getElementById('minimap-view');
      if (miniView && key !== miniKey) {
        miniKey = key;
        const [x, y, w, h] = key.split(' ');
        miniView.setAttribute('x', x);
        miniView.setAttribute('y', y);
        miniView.setAttribute('width', w);
        miniView.setAttribute('height', h);
      }

      // Labels: close-up parts, stage names, the selection, the rest; collisions push lower-priority labels aside.
      const W = el.clientWidth;
      const H = el.clientHeight;
      pinLayer.dataset.detail = s.shot === 'medium' || s.shot === 'close' ? '1' : '0';
      pinLayer.dataset.shot = s.shot;
      const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
      const overlaps = (r: { x: number; y: number; w: number; h: number }) =>
        placed.some((q) => Math.abs(q.x - r.x) * 2 < q.w + r.w && Math.abs(q.y - r.y) * 2 < q.h + r.h);
      // Stage names and the batch tag stay left of the camera controls (hidden during the walkthrough).
      const keepRight = s.walk ? 8 : W >= 640 ? CONTROLS_WIDTH + 4 : 16;
      // The floating camera buttons count as taken space, so no label slides under them.
      for (const id of ['camera-controls']) {
        const r = document.getElementById(id)?.getBoundingClientRect();
        const host = el.getBoundingClientRect();
        if (r && r.width > 0) placed.push({ x: r.left - host.left + r.width / 2, y: r.top - host.top + r.height / 2, w: r.width + 12, h: r.height + 12 });
      }
      const put = (key: string, world3: THREE.Vector3 | null, w: number, h: number, tries: number[][], cx = 0, keepIn = false) => {
        const node = pinEls.get(key);
        if (!node) return;
        const p = world3 ? project(world3, W, H) : null;
        const off = !p || p.x < -60 || p.y < -60 || p.x > W + 60 || p.y > H + 60;
        node.style.visibility = off ? 'hidden' : 'visible';
        if (off || !p) return;
        // keepIn: shift each candidate sideways so the whole label stays on screen and clear of the controls.
        const fit = (t: number[]) => (keepIn ? [Math.max(8 + w / 2, Math.min(W - keepRight - w / 2, p.x + t[0])) - p.x, t[1]] : t);
        let chosen = fit(tries[0]);
        for (const t0 of tries) {
          const t = fit(t0);
          if (!overlaps({ x: p.x + t[0] + cx, y: p.y + t[1], w, h })) {
            chosen = t;
            break;
          }
        }
        placed.push({ x: p.x + chosen[0] + cx, y: p.y + chosen[1], w, h });
        node.style.transform = `translate3d(${(p.x + chosen[0]).toFixed(1)}px, ${(p.y + chosen[1]).toFixed(1)}px, 0)`;
        node.style.setProperty('--lx', `${-chosen[0]}px`);
        node.style.setProperty('--ly', `${-chosen[1]}px`);
        node.dataset.displaced = chosen[0] || chosen[1] ? '1' : '0';
      };
      // Part labels: every named part in a close-up. In the walkthrough on a phone, only the part the caption is
      // about; on wider screens the caption bubble's own dot marks that part instead.
      const bubble = s.walk ? document.getElementById('walk-caption') : null;
      const floating = bubble?.dataset.float === '1';
      const closeTarget = s.shot === 'close' ? s.shotHotspot : null;
      let parts: Array<[HotspotId, number]> = closeTarget ? PART_NAMES[closeTarget].map((_, i) => [closeTarget, i] as [HotspotId, number]) : [];
      if (s.walk) {
        const k = walkKeyNow(s.walk.step, s.simSec).target;
        parts = !floating && 'hotspot' in k && k.part !== undefined ? [[k.hotspot, k.part]] : [];
      }
      const partsKey = `${parts.map((p) => p.join(':')).join(',')}|${getLang()}`;
      if (partsFor !== partsKey) {
        partsFor = partsKey;
        for (let i = 0; i < MAX_PARTS; i++) {
          const node = pinEls.get(`part-${i}`);
          if (node) node.querySelector('.part-text')!.textContent = parts[i] ? tr(PART_NAMES[parts[i][0]][parts[i][1]]) : '';
        }
      }
      for (let i = 0; i < MAX_PARTS; i++) {
        const node = pinEls.get(`part-${i}`);
        const pos = parts[i] ? world.part(parts[i][0], parts[i][1], new THREE.Vector3()) : null;
        const w = node?.offsetWidth ?? 120;
        put(`part-${i}`, pos, w, 26, [[0, 0], [0, -30], [0, 30], [0, -60], [0, 60]], w / 2);
      }
      // Walkthrough caption bubble: beside what the current shot is about, joined to it by a line.
      if (bubble && floating) {
        const k = keysAround(WALK[s.walk!.step], s.simSec).a.target;
        // A new target picks its side afresh (right first, where the framing leaves room); one target keeps its side.
        const forKey = 'batch' in k ? 'batch' : `${k.hotspot}:${k.part ?? ''}`;
        if (forKey !== calloutFor) [calloutFor, calloutSide] = [forKey, null];
        const at3 = ('batch' in k ? world.batchMarker(s.simSec, calloutTmp) : (k.part !== undefined && world.part(k.hotspot, k.part, calloutTmp)) || world.anchor(k.hotspot, calloutTmp)).clone();
        const a = project(at3, W, H);
        // In a close-up the part is large on screen: keep the bubble about 0.7 m away from its centre, so it
        // never covers what it names (a phone screen, a valve); in wide shots it stays a short line away.
        const metre = project(at3.add(calloutTmp.set(1, 0, 0)), W, H);
        const gap = Math.max(CALLOUT_GAP, Math.min(180, Math.hypot(metre.x - a.x, metre.y - a.y) * 0.7));
        calloutDot = a;
        const bar = document.getElementById('walk-bar')?.getBoundingClientRect();
        const mm = document.querySelector('[data-testid="minimap-box"]')?.getBoundingClientRect();
        const free = { left: 12, top: 12, right: W - 12, bottom: (bar && bar.height > 0 ? bar.top : H - 96) - 4 };
        const size = { w: bubble.offsetWidth, h: bubble.offsetHeight };
        // Stay clear of the mini-map, and of other checkpoint markers on screen (their machines are in shot);
        // if that leaves no room, only the mini-map is avoided.
        const mini: Rect[] = mm && mm.width > 0 ? [{ x: mm.left - 8, y: mm.top - 8, w: mm.width + 16, h: mm.height + 16 }] : [];
        const pins: Rect[] = [];
        // In close-ups the markers matter less than the part itself, and avoiding them can push the bubble
        // across the part; avoid them only in wider shots.
        if (walkKeyNow(s.walk!.step, s.simSec).span > 5) for (const h of HOTSPOTS) {
          const q = project(world.anchor(h.id, tmpB), W, H);
          if (q.x > 0 && q.y > 0 && q.x < W && q.y < H && Math.hypot(q.x - a.x, q.y - a.y) > 30) pins.push({ x: q.x - 24, y: q.y - 24, w: 48, h: 48 });
        }
        const first = walkKeyNow(s.walk!.step, s.simSec).side ?? 'right';
        let c = placeCallout(a, size, free, [...mini, ...pins], calloutSide, gap, first);
        if (!c.fit) c = placeCallout(a, size, free, mini, calloutSide, gap, first);
        calloutSide = c.side;
        // Glide to new spots (cuts between parts, a moving truck); jump when motion is reduced.
        const f = !calloutAt || s.reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
        calloutAt = calloutAt ? { x: calloutAt.x + (c.x - calloutAt.x) * f, y: calloutAt.y + (c.y - calloutAt.y) * f } : { x: c.x, y: c.y };
        const box = { ...calloutAt, ...size };
        // The line leaves the edge that faces the part right now, so it never crosses the text while gliding.
        const side: Side = a.x <= box.x ? 'right' : a.x >= box.x + box.w ? 'left' : a.y <= box.y ? 'below' : 'above';
        const from = attachPoint(side, box, a);
        bubble.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
        bubble.style.setProperty('--px', `${from.x.toFixed(1)}px`);
        bubble.style.setProperty('--py', `${from.y.toFixed(1)}px`);
        bubble.style.setProperty('--lx', `${(a.x - box.x - from.x).toFixed(1)}px`);
        bubble.style.setProperty('--ly', `${(a.y - box.y - from.y).toFixed(1)}px`);
        bubble.dataset.pointer = a.x < 0 || a.y < 0 || a.x > W || a.y > H ? '0' : '1';
        bubble.style.visibility = 'visible';
      } else {
        calloutAt = null;
        calloutSide = null;
        calloutDot = null;
      }
      for (let i = uplinks.length - 1; i >= 0; i--) {
        const u = uplinks[i];
        const age = now - u.t0;
        if (age > UPLINK_MS || !s.walk) {
          u.node.remove();
          uplinks.splice(i, 1);
          continue;
        }
        // The carton's and phone's markers float beside them; their records rise from the object itself
        // (the carton's top, the phone's top centre), so the line never crosses a label, a screen or the caption's line.
        const from = u.id === 'carton-qr' ? world.part(u.id, 1, new THREE.Vector3())! : u.id === 'shopper-phone' ? world.part(u.id, 2, new THREE.Vector3())! : world.anchor(u.id, new THREE.Vector3());
        const p = project(from, W, H);
        const top = Math.max(64, p.y - 230); // room for the cloud icon above the line
        u.node.style.transform = `translate3d(${p.x.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
        u.node.style.height = `${Math.max(40, p.y - top).toFixed(1)}px`;
      }
      const near = [[0, 0], [0, -44], [40, -30], [-40, -30], [46, 0], [-46, 0], [0, 44], [50, -50], [-50, -50]];
      const order = HOTSPOTS.map((h) => h.id).sort((a, b) => (a === s.selected ? -1 : b === s.selected ? 1 : 0));
      // On a phone at Fit all, 13 markers would bury the stage names: show the names (tap one to zoom in) and
      // the checkpoint list instead; markers return in the closer shots.
      const crowded = W < 640 && s.shot === 'all' && !s.walk;
      pinLayer.dataset.crowded = crowded ? '1' : '0';
      // In walkthrough close-ups the caption's dot marks the part; a marker floating above the machine would compete.
      const closeWalk = !!s.walk && walkKeyNow(s.walk.step, s.simSec).span <= 6;
      for (const id of order) {
        if (crowded || closeWalk) {
          const node = pinEls.get(`pin-${id}`);
          if (node) node.style.visibility = 'hidden';
          continue;
        }
        put(`pin-${id}`, world.anchor(id, new THREE.Vector3()), 42, 42, near);
      }
      const dotOnly = crowded || !!s.walk; // a small dot instead of the batch tag (styled in index.css)
      put('batch', world.batchMarker(s.simSec, new THREE.Vector3()), dotOnly ? 24 : 112, 24, [[0, -30], [64, -26], [-64, -26], [0, 30], [74, 10], [0, -56], [-40, 40]], 0, true);
      // Stage names go after the markers and the batch marker, and step aside from them: a marker stays on its machine,
      // and no marker covers a name (the Shopper name sits among four markers at Fit all).
      // Place stage names right to left (5 to 1) on phones: a later number then never lands above an earlier one
      // where sites crowd together.
      for (const st of W < 640 ? [...STAGES].reverse() : STAGES) {
        const node = pinEls.get(`stage-${st.id}`);
        // A little padding in the collision box keeps neighbouring stage names from touching.
        put(`stage-${st.id}`, tmp.set(...SITES[st.id].label).clone(), (node?.offsetWidth ?? 90) + 14, (node?.offsetHeight ?? 28) + 10, [[0, 0], [0, -30], [0, 30], [0, -56], [0, 56], [-60, -30], [60, -30], [0, -84], [0, 84], [-100, 0], [-100, -40], [-100, 40], [40, 70], [-60, 70], [0, 112]], 0, true);
      }
      const batchNode = pinEls.get('batch');
      if (batchNode && batchNode.style.visibility !== 'hidden') {
        const p = project(world.batchMarker(s.simSec, tmpB), W, H);
        // The caption's own dot already marks the batch when they meet: one marker, not two touching.
        // In a walkthrough close-up the caption already points at the batch, and the marker would float off it.
        const closeUp = !!s.walk && floating && walkKeyNow(s.walk.step, s.simSec).span <= 6;
        if (closeUp || (calloutDot && Math.hypot(p.x - calloutDot.x, p.y - calloutDot.y) < 56)) batchNode.style.visibility = 'hidden';
      }
    });

    return () => {
      stopFrame();
      unsubCam();
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      world.dispose();
      renderer.dispose();
      canvas.remove();
      delete window.__growplus;
    };
  }, []);

  return (
    <div ref={host} className="absolute inset-0 overflow-hidden" data-testid="scene">
      <div ref={uplinkRef} className="pointer-events-none absolute inset-0 z-[5]" data-testid="uplinks" />
      <div ref={layer} className="pin-layer pointer-events-none absolute inset-0" data-detail="0" data-shot="all" data-ai={aiLens ? '1' : '0'} data-trace={tracing ? '1' : '0'} data-walk={walking ? '1' : '0'}>
        {STAGES.map((st) => (
          <button
            key={st.id}
            type="button"
            tabIndex={-1}
            data-pin={`stage-${st.id}`}
            className="stage-label pointer-events-auto"
            onClick={() => appStore.getState().goStage(st.id)}
          >
            <span className="stage-num">{st.index}</span>
            {t(st.name)}
          </button>
        ))}
        {Array.from({ length: MAX_PARTS }, (_, i) => (
          <div key={i} data-pin={`part-${i}`} data-testid="part-label" className="part-label" aria-hidden="true">
            <span className="part-dot" />
            <span className="part-text" />
          </div>
        ))}
        {HOTSPOTS.map((h) => {
          const recorded = hotspotRecorded(h.id, released);
          return (
            <button
              key={h.id}
              id={`pin-${h.id}`}
              type="button"
              data-pin={`pin-${h.id}`}
              data-status={recorded ? 'recorded' : 'awaiting'}
              data-in-trace={inTrace?.has(h.id) ? '1' : undefined}
              tabIndex={walking ? -1 : undefined}
              aria-pressed={selected === h.id}
              aria-label={recorded ? t('{name}: recorded. Open details.', { name: t(h.name) }) : t('{name}: waiting for the batch. Open details.', { name: t(h.name) })}
              className="pin pointer-events-auto"
              onClick={() => appStore.getState().select(h.id, `pin-${h.id}`)}
            >
              <span className="pin-dot" aria-hidden="true">
                <Drop />
              </span>
              <span className="pin-label" aria-hidden="true">
                {t(h.name)}
              </span>
            </button>
          );
        })}
        <div data-pin="batch" className="batch-marker" aria-hidden="true">
          <span className="batch-dot" />
          NTF-2026-889
        </div>
      </div>
    </div>
  );
}
