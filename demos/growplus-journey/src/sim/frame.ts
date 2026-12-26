// One requestAnimationFrame loop: the clock ticks first, then the renderer draws, every frame.
type FrameFn = (realDtSec: number, nowMs: number) => void;

const subscribers = new Set<FrameFn>();

export function onFrame(fn: FrameFn): () => void {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function startLoop(tick: (realDtSec: number) => void): () => void {
  let last = performance.now();
  let raf = 0;
  // Returning from a hidden tab restarts the frame clock, so no time passes while hidden.
  const onVisible = () => {
    last = performance.now();
  };
  document.addEventListener('visibilitychange', onVisible);
  const loop = (now: number) => {
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    tick(dt);
    for (const fn of subscribers) fn(dt, now);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
