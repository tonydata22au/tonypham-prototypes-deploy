import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startCloud } from './cloud';
import { appStore } from './store';
import './index.css';

// Read-only snapshot for browser tests and presenters' debugging.
(window as unknown as { __growplusState: () => object }).__growplusState = () => {
  const s = appStore.getState();
  return { released: s.released, emitted: s.emitted, source: s.source, cloud: s.cloud, trace: !!s.trace, simSec: s.simSec, speed: s.speed, selected: s.selected, vehicle: s.vehicle, drawerOpen: s.drawerOpen, listOpen: s.listOpen, page: s.page, reducedMotion: s.reducedMotion, webgl: s.webgl, shot: s.shot, walk: s.walk };
};

startCloud();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
