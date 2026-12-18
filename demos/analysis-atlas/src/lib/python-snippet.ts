// Shared by the Python check script and the drawer, so src/ never imports scripts/.
export const STDLIB = new Set(('abc argparse ast asyncio base64 bisect builtins calendar collections contextlib copy csv dataclasses datetime decimal ' +
  'difflib enum fractions functools gc glob gzip hashlib heapq hmac html http io itertools json logging math operator os pathlib pickle ' +
  'platform pprint queue random re secrets shutil statistics string struct subprocess sys tempfile textwrap threading time timeit types ' +
  'typing unicodedata urllib uuid warnings zlib __future__').split(' '));
// Packages installed in .venv (requirements-check.txt); sklearn is its import name.
const VENV = new Set(['numpy', 'pandas', 'scipy', 'statsmodels', 'sklearn', 'lifelines']);

export const importsOf = (src: string): string[] => {
  const out = new Set<string>();
  for (const line of src.split('\n')) {
    const from = /^\s*from\s+([A-Za-z_]\w*)[\w.]*\s+import\b/.exec(line);
    if (from) { out.add(from[1]); continue; }
    const imp = /^\s*import\s+(.+)$/.exec(line);
    if (imp) for (const part of imp[1].split(',')) { const m = /^\s*([A-Za-z_]\w*)/.exec(part); if (m) out.add(m[1]); }
  }
  return [...out];
};

export const classifySnippet = (src: string): 'run' | 'listed' =>
  importsOf(src).every((m) => STDLIB.has(m) || VENV.has(m)) ? 'run' : 'listed';
