import { useSyncExternalStore } from 'react';

let snapshot = { w: typeof window === 'undefined' ? 1440 : window.innerWidth, h: typeof window === 'undefined' ? 900 : window.innerHeight };

function subscribe(cb: () => void) {
  const on = () => {
    snapshot = { w: window.innerWidth, h: window.innerHeight };
    cb();
  };
  window.addEventListener('resize', on);
  return () => window.removeEventListener('resize', on);
}

/** Window size, so panels and the camera use the same breakpoints. */
export const useViewport = () => useSyncExternalStore(subscribe, () => snapshot);
