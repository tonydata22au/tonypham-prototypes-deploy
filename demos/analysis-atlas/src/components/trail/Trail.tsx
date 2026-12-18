'use client';
import type { AtlasGraph } from '@/lib/tree/graph';

export interface TrailProps { graph: AtlasGraph; path: string[]; onJump: (index: number) => void }

/** The answers so far as one sentence: "A → B → **Method**". Item i keeps its index in `path` (root is 0, hidden). */
export function Trail({ graph, path, onJump }: TrailProps) {
  const last = path.length - 1;
  return (
    <nav aria-label="Your path" className="text-sm">
      <ol className="m-0 list-none p-0 leading-snug">
        {path.slice(1).map((id, k) => {
          const i = k + 1;
          const n = graph.nodes.get(id);
          const label = n?.label ?? id;
          return (
            <li key={id} className="inline">
              {k > 0 && <span aria-hidden="true" className="whitespace-pre">{' → '}</span>}
              <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => onJump(i)} aria-current={i === last ? 'step' : undefined}>
                {n?.kind === 'method' ? <strong>{label}</strong> : label}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
