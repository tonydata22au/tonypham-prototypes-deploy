import { STAGES } from '../data/fixture';
import { toMap } from '../scene/camera';
import { ROUTES, SITES, traceLegs } from '../scene/layout';
import { panelSize, useApp } from '../store';
import { EDGE, GAP, isPhone, panelBox } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';

type XZ = readonly number[];
const pts = (path: readonly XZ[]) =>
  path
    .map(([x, z]) => {
      const m = toMap(x, z);
      return `${m.u.toFixed(1)},${m.w.toFixed(1)}`;
    })
    .join(' ');

// Map area: every site and road, with a margin. Computed once; the world does not move.
const ALL = [...Object.values(ROUTES).flat(), ...Object.values(SITES).flatMap((s) => [-1, 1].flatMap((dx) => [-1, 1].map((dz) => [s.center[0] + dx * s.half[0], s.center[2] + dz * s.half[1]])))].map(
  ([x, z]) => toMap(x, z),
);
const PAD = 6;
export const MAP_BOX = {
  minU: Math.min(...ALL.map((p) => p.u)) - PAD,
  maxU: Math.max(...ALL.map((p) => p.u)) + PAD,
  minW: Math.min(...ALL.map((p) => p.w)) - PAD,
  maxW: Math.max(...ALL.map((p) => p.w)) + PAD,
};
const MAP_W = 160;
const MAP_H = Math.round((MAP_W * (MAP_BOX.maxW - MAP_BOX.minW)) / (MAP_BOX.maxU - MAP_BOX.minU));

/** A small map of the landscape. The dark outline is what the camera shows; the Viewer moves it every frame. */
export function MiniMap() {
  const released = useApp((s) => s.released);
  const tracing = useApp((s) => !!s.trace);
  const walking = useApp((s) => !!s.walk);
  const { w, h } = useViewport();
  // The checkpoint list and the bottom sheet need this corner; short windows and phones have no room for it.
  const covered = useApp((s) => s.listOpen || (panelSize(s) !== 'none' && panelBox(w, h, true).side === 'bottom'));
  const t = useT();
  if (!walking && (covered || isPhone(w, h) || h < 700)) return null;
  return (
    <div
      className="hud panel pointer-events-none absolute z-20 rounded-xl p-1 max-sm:hidden"
      style={walking ? { right: GAP, top: GAP } : { left: EDGE, bottom: `calc(var(--bar-top) + ${GAP}px)` }}
      id="minimap-box"
      data-testid="minimap-box"
    >
      <svg
        width={MAP_W}
        height={MAP_H}
        viewBox={`${MAP_BOX.minU} ${MAP_BOX.minW} ${MAP_BOX.maxU - MAP_BOX.minU} ${MAP_BOX.maxW - MAP_BOX.minW}`}
        role="img"
        aria-label={t('Mini-map. The dark outline shows the part of the landscape in view.')}
        data-testid="minimap"
        className="block"
      >
        <rect x={MAP_BOX.minU} y={MAP_BOX.minW} width={MAP_BOX.maxU - MAP_BOX.minU} height={MAP_BOX.maxW - MAP_BOX.minW} fill="#E2E8F0" />
        {Object.entries(ROUTES).map(([k, path]) => (
          <polyline key={k} points={pts(path)} fill="none" stroke="#94A3B8" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {STAGES.map((st) => {
          const s = SITES[st.id];
          const [cx, , cz] = s.center;
          const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([dx, dz]) => [cx + dx * s.half[0], cz + dz * s.half[1]]);
          const c = toMap(cx, cz);
          return (
            <g key={st.id} data-site={st.id}>
              <polygon points={pts(corners)} fill="#086D46" fillOpacity={0.22} stroke="#086D46" strokeWidth={0.8} />
              <circle cx={c.u} cy={c.w} r={4.2} fill="#086D46" />
              <text x={c.u} y={c.w + 2.1} textAnchor="middle" fontSize={6} fontWeight={700} fill="#fff">
                {st.index}
              </text>
            </g>
          );
        })}
        {tracing &&
          traceLegs(released).map((leg, i) => (
            <polyline key={i} points={pts(leg)} fill="none" stroke="#FFCE02" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" data-testid="minimap-trace" />
          ))}
        <polygon id="minimap-view" data-testid="minimap-view" points="" strokeLinejoin="round" fill="#086D46" fillOpacity={0.1} stroke="#0F172A" strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
