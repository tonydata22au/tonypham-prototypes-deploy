import { HOTSPOTS, STAGES } from '../data/fixture';
import type { HotspotId, StageId } from '../data/types';
import { hotspotRecorded } from '../data/twin';
import { appStore, panelSize, useApp } from '../store';
import { DOCK_WIDTH, EDGE, GAP, LIST_WIDTH, cameraRight, isPhone, panelBox } from './sizes';
import { useViewport } from './useViewport';
import { useT } from './useT';

// A schematic 2D map: same stages, same hotspots, same store and inspector as the 3D view.
const BOX: Record<StageId, { x: number; y: number; w: number; h: number }> = {
  farm: { x: 20, y: 40, w: 190, h: 140 },
  factory: { x: 240, y: 120, w: 220, h: 150 },
  depot: { x: 490, y: 40, w: 180, h: 110 },
  store: { x: 700, y: 150, w: 140, h: 110 },
  consumer: { x: 860, y: 190, w: 110, h: 90 },
};
const SPOT: Record<HotspotId, [number, number]> = {
  'milking-station': [80, 110],
  'raw-milk-silo': [160, 140],
  'ingredient-warehouse': [270, 240],
  'mixing-station': [290, 175],
  'uht-unit': [320, 200],
  'aseptic-filler': [410, 180],
  'fg-warehouse': [460, 245],
  'rfid-dock-gate': [620, 100],
  'delivery-van': [680, 150],
  'receiving-scanner': [740, 220],
  'smart-shelf': [800, 200],
  'carton-qr': [900, 240],
  'shopper-phone': [940, 230],
};

export function FallbackMap() {
  const released = useApp((s) => s.released);
  const selected = useApp((s) => s.selected);
  const error = useApp((s) => s.webglError);
  const panel = useApp(panelSize); // the map keeps clear of an open panel
  const { w, h } = useViewport();
  const box = panelBox(w, h, panel === 'full');
  const t = useT();
  return (
    <div
      className="absolute inset-0 overflow-auto bg-[#eef2f8]"
      style={{
        paddingTop: `calc(var(--header-h) + var(--kpi-h) + ${2 * GAP}px)`,
        paddingBottom: `calc(var(--bar-top) + ${GAP + (panel !== 'none' && box.side === 'bottom' ? box.height : 0)}px)`,
        paddingLeft: isPhone(w, h) ? GAP : EDGE + DOCK_WIDTH + LIST_WIDTH + 2 * GAP,
        paddingRight: cameraRight(w, h, panel !== 'none'),
      }}
    >
      <div role="alert" className="mx-auto mb-3 max-w-3xl rounded-2xl border-2 border-ink bg-white p-3 text-[14px]" data-testid="webgl-fallback">
        <p className="font-bold text-ink">{t('The 3D view could not start in this browser.')}</p>
        <p className="text-slate-700">
          {t('Reason: {reason} The same batch record, checkpoints and inspector work here: use the map or the checkpoint list.', { reason: error ?? t('WebGL is unavailable.') })}
        </p>
      </div>
      <svg viewBox="0 0 1000 320" className="mx-auto block w-full max-w-5xl" role="img" aria-label={t('Schematic map of the five stages from farm to shopper')}>
        <path d="M150 170 C 230 300, 300 290, 360 270 S 520 160, 600 150 S 760 250, 900 260" fill="none" stroke="#CBD5E1" strokeWidth="18" strokeLinecap="round" />
        {STAGES.map((s) => {
          const b = BOX[s.id];
          return (
            <g key={s.id}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="14" fill={s.id === 'farm' ? '#C9DDBE' : s.id === 'store' ? '#DBE7F6' : '#FFFFFF'} stroke="#0F172A" strokeWidth="1.5" />
              <text x={b.x + 12} y={b.y + 24} fontSize="16" fontWeight="700" fill="#0F172A">
                {s.index} · {t(s.name)}
              </text>
            </g>
          );
        })}
        {HOTSPOTS.map((h) => {
          const [x, y] = SPOT[h.id];
          const rec = hotspotRecorded(h.id, released);
          return (
            <g key={h.id} onClick={() => appStore.getState().select(h.id, `pin-${h.id}`)} style={{ cursor: 'pointer' }} aria-hidden="true">
              <circle cx={x} cy={y} r={selected === h.id ? 13 : 10} fill={selected === h.id ? '#065A3A' : rec ? '#086D46' : '#FFFFFF'} stroke={rec ? '#FFFFFF' : '#64748B'} strokeWidth="3" strokeDasharray={rec ? undefined : '4 3'} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
