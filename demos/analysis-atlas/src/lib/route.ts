import type { AtlasGraph } from '@/lib/tree/graph';

export const TAB_IDS = ['result', 'try', 'use', 'evidence'] as const;
export type TabId = (typeof TAB_IDS)[number];
export type Target =
  | { kind: 'node'; id: string }
  | { kind: 'method'; id: string; tab: TabId }
  | { kind: 'playbook'; id?: string; method?: string; tab?: TabId };

const asTab = (s?: string): TabId => (TAB_IDS as readonly string[]).includes(s ?? '') ? (s as TabId) : 'result';
const dec = (s: string): string | null => { try { return decodeURIComponent(s); } catch { return null; } };

/**
 * `#/m/<id>[/<tab>]`, `#/n/<id>`, `#/p`, `#/p/<pb>`, `#/p/<pb>/m/<id>[/<tab>]`.
 * An unknown tab gives `result`. An unknown playbook gives `{ kind: 'playbook' }`; an unknown method under a known one gives the playbook alone.
 * Without `playbookIds` every playbook id counts as unknown. A method or node the graph lacks gives null (outside a playbook).
 */
export function parseHash(h: string, g?: AtlasGraph, playbookIds: string[] = []): Target | null {
  if (!h.startsWith('#/')) return null;
  const seg = h.slice(2).split('/');
  const hasMethod = (id: string) => !g || g.nodes.has(`m:${id}`);
  if (seg[0] === 'm' && seg.length >= 2 && seg.length <= 3 && seg[1]) {
    const id = dec(seg[1]);
    return id !== null && hasMethod(id) ? { kind: 'method', id, tab: asTab(seg[2]) } : null;
  }
  if (seg[0] === 'n' && seg.length === 2 && seg[1]) {
    const id = dec(seg[1]);
    return id !== null && (!g || g.nodes.has(id)) ? { kind: 'node', id } : null;
  }
  if (seg[0] === 'p' && seg.length === 1) return { kind: 'playbook' };
  if (seg[0] === 'p') {
    const id = dec(seg[1] ?? '');
    if (!id || !playbookIds.includes(id)) return { kind: 'playbook' };
    const method = seg[2] === 'm' && seg[3] && seg.length <= 5 ? dec(seg[3]) : null;
    return method && hasMethod(method) ? { kind: 'playbook', id, method, tab: asTab(seg[4]) } : { kind: 'playbook', id };
  }
  return null;
}

export function toHash(t: Target): string {
  const e = encodeURIComponent;
  const tab = (x?: TabId) => (x && x !== 'result' ? `/${x}` : '');
  if (t.kind === 'node') return `#/n/${e(t.id)}`;
  if (t.kind === 'method') return `#/m/${e(t.id)}${tab(t.tab)}`;
  return `#/p${t.id ? `/${e(t.id)}${t.method ? `/m/${e(t.method)}${tab(t.tab)}` : ''}` : ''}`;
}
