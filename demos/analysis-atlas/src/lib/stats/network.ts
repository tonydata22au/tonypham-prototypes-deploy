/**
 * PageRank by power iteration. `edges` are directed [from, to] pairs. A page with no out-links shares its rank with every page.
 * Ranks add to 1 and match the exact solution of r = d·M·r + (1-d)/n.
 */
export function pagerank(n: number, edges: [number, number][], damping = 0.85, tol = 1e-13, maxIter = 2000): number[] {
  if (n <= 0) return [];
  const out = Array.from({ length: n }, () => [] as number[]);
  for (const [u, v] of edges) out[u].push(v);
  let r = new Array(n).fill(1 / n);
  for (let it = 0; it < maxIter; it++) {
    const next = new Array(n).fill((1 - damping) / n);
    let dangling = 0;
    for (let u = 0; u < n; u++) {
      if (!out[u].length) dangling += r[u];
      else for (const v of out[u]) next[v] += (damping * r[u]) / out[u].length;
    }
    for (let v = 0; v < n; v++) next[v] += (damping * dangling) / n;
    const diff = next.reduce((s, x, i) => s + Math.abs(x - r[i]), 0);
    r = next;
    if (diff < tol) break;
  }
  return r;
}

/** Dijkstra from `source` over directed weighted edges [from, to, cost ≥ 0]. Distance is Infinity where no route exists. shortcut: O(n²) scan, fine for demo-size graphs; use a heap beyond a few thousand nodes. */
export function dijkstra(n: number, edges: [number, number, number][], source: number): number[] {
  const adj = Array.from({ length: n }, () => [] as [number, number][]);
  for (const [u, v, w] of edges) adj[u].push([v, w]);
  const dist = new Array(n).fill(Infinity), done = new Array(n).fill(false);
  if (source >= 0 && source < n) dist[source] = 0;
  for (let k = 0; k < n; k++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) break;
    done[u] = true;
    for (const [v, w] of adj[u]) if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;
  }
  return dist;
}
