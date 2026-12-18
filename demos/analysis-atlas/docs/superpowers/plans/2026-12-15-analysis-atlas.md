# Analysis Atlas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** build Analysis Atlas, a static web demo. A non-expert walks a left-to-right issue tree (or types into a Cmd+K bar) to one of 240 data analysis methods. Each method has a formula, sandbox, plain-English verdict, sourced examples, repos and papers. Publish it to the owner's demo site, early first and then in batches.

**Architecture:** a Next.js App Router app, statically exported to `out/` and published with `scripts/publish`. Content is typed TypeScript. Each of the 12 big questions has a small eager "pack" (its tree and method stubs, which feed the canvas and search) and a lazy "details" chunk (the full method records). Pure libraries do the stats, tree layout, search, routing and playback. Unit tests check them against Python reference values, and React components sit on top.

**Tech Stack:** Next.js 16.5 (`output: 'export'`), React, TypeScript, Tailwind CSS 4.3, motion 15.0, @xyflow/react 13.1 + @dagrejs/dagre 3.1, katex 0.19, lucide-react, Vitest 5 + Testing Library + jsdom, Playwright 1.66 + @axe-core/playwright, tsx. The Python checks run in a uv venv on Python 3.14 (numpy, pandas, scipy, statsmodels, scikit-learn).

**Spec:** [docs/superpowers/specs/2026-12-15-analysis-atlas-design.md](../specs/2026-12-15-analysis-atlas-design.md) (approved), with the [brief](../specs/2026-12-15-analysis-atlas-brief.md) and [research candidates](../specs/2026-12-15-analysis-atlas-research-candidates.json).
**Method ids (an appendix to this plan):** [2026-12-15-analysis-atlas-methods.json](2026-12-15-analysis-atlas-methods.json) lists all 240 methods (36 from research). For each one it gives the `id`, name, question, group, `batch` and `source`. Every task uses these ids. Never rename one.

## Global Constraints

- All app code lives in `demos/analysis-atlas/`. All commands below run from that folder unless a command says otherwise.
- **Never commit.** Agent Flow says to leave changes uncommitted, and this checkout's branch (`demo/bvbank-radar`) accepts changes only in `demos/bvbank-radar/`. Every "Commit" step in this plan means "leave it uncommitted".
- Static files only: `output: 'export'`, `images: { unoptimized: true }`, with no API routes, server actions, middleware, runtime secrets or keys.
- Install exact versions (`npm i -E`): next 16.5.x, @xyflow/react 13.1.x, motion 15.0.x, katex 0.19.x and tailwindcss 4.3.x. Use npm, because `scripts/stage` runs `npm ci`.
- The Python checks use `.venv` made with `uv venv --python 3.14 .venv`. Packages are listed in `requirements-check.txt`. Run Python with `-I`.
- Build, Review, Verify and Finish run on Sonnet 5.5 at medium effort, and so do any helper agents in them.
- Skills: use `frontend-design`, `frontend-design-direction`, `motion-patterns`, `react-flow`, `vercel-react-best-practices`, `web-design-guidelines`, `accessibility` and `dataviz` where they apply.
- Fixed on-screen copy, word for word:
  - "Illustrative: simulated numbers, not computed by this method"
  - "Typical use (illustrative)"
  - "Full guide coming"
  - "New research"
  - "No widely used implementation found"
  - "Built by Tony Pham"
  - The checkout verdict: "If yes: Difference-in-Differences. If you only have before/after for everyone: Interrupted Time Series."
- English only. No choice label may need a statistics term to answer.
- Never invent facts: every URL must come from a tool result in that session. No organisation is named without its `sourceUrl`. Star counts come only from `src/content/repos.snapshot.json`.
- Tree rules:
  - No node except `root` has more than 7 children.
  - Every method in `methods.json` is reachable.
  - The shortest path from its question node to each method is 2–5 edges.
  - Kriging appears under both q04 and q10.
- Sandboxes:
  - Each has 4–5 sliders and a seeded random generator (default seed 42).
  - A sandbox is `real` when an exact calculation fits in about 60 lines of TypeScript with no machine-learning library and is tested against Python. Otherwise it is `illustrative`.
  - These must be real: Pearson, Spearman, Kendall; the 4 t-tests; Mann-Whitney U, Wilcoxon, Kruskal-Wallis, one-way ANOVA; chi-square, Fisher's exact, McNemar; z-score, modified z-score, Tukey fences; mean, median, SD, IQR, MAD, skewness, kurtosis; OLS and polynomial regression; Kaplan-Meier, log-rank; Difference-in-Differences; Bonferroni, Benjamini-Hochberg; Bayesian A/B, multi-armed bandits (Thompson runs), Monte Carlo, queueing (Erlang C); moving average, k-means, PageRank, Dijkstra, TF-IDF, FFT.
- Motion: path playback takes 300 ms per step. Dimmed branches show at 25% opacity. `prefers-reduced-motion` sets the step time to 0.
- Viewports to support: 1440×900 and 390×844. Text contrast meets WCAG AA.
- Publishing: only with `scripts/publish analysis-atlas <absolute path to out>`, run from a fresh clone of `tonydata22au/tonypham-prototypes-deploy`. Never merge the PR, push to `main` or set secrets.
- The link checker's User-Agent is `AnalysisAtlasLinkCheck/1.0`, with no personal details.
- graphify: build a graph of `demos/analysis-atlas/src` after Task 15, then update it after each published question.
- agentmemory: save each settled decision or solved gotcha to project `tonypham-prototypes-deploy`.

## Review Focus

1. **Slider extremes.** Sliders at their minimum or maximum (tiny n, zero variance, all ties, empty cells) can make a calculation return `NaN` or `Infinity`. The user should see "—" and the banner "Not enough variation to tell yet", never "NaN". **Test:** `tests/sandbox/extremes.test.ts` (Task 13) runs every loaded sandbox at every slider's min and max.
2. **Odd Cmd+K input.** Empty text, gibberish, a 500-character paste, or only stopwords ("the a of") must not throw. The user sees "No match yet: describe what you want to find out" and the 12 questions. **Test:** `search()` cases in Task 9.
3. **Bad deep links.** A malformed or unknown hash (`#/m/nope`, `#/x/1`, `#/m/`) opens the landing state with no error. **Test:** `parseHash` cases in Task 12.
4. **A method on two paths.** Kriging sits under q04 and q10, so a deep link to it must pick the same path every time: the canonical one through q04. **Test:** `canonicalPath(g, 'kriging')[1] === 'q04'` in Task 5.
5. **Esc order on a phone.** With the drawer and the Cmd+K bar both open, Esc closes the Cmd+K bar first, then the drawer, and focus returns to the node that opened the drawer. **Test:** a unit test in Task 14 and an E2E phone step in Task 22.

---

## File Structure

```
demos/analysis-atlas/
  package.json  next.config.ts  tsconfig.json  postcss.config.mjs  vitest.config.ts  playwright.config.ts
  .gitignore (node_modules .next out .venv test-results playwright-report graphify-out)
  requirements-check.txt  README.md
  src/app/{layout.tsx,page.tsx,globals.css}
  src/content/types.ts            # every shared content type (below)
  src/content/checklist.json      # copy of the plan appendix methods.json
  src/content/validate.ts         # validatePacks / validateDetails (pure)
  src/content/index.ts            # PACKS (eager) + loadDetails(qid) (lazy import per question)
  src/content/repos.snapshot.json # written only by scripts/snapshot-repos.ts
  src/content/qNN/pack.ts         # QuestionPack for qNN (tree + stubs)
  src/content/qNN/details.ts      # Record<methodId, MethodDetail> for qNN (lazy chunk)
  src/content/qNN/methods/<id>.ts # default export MethodDetail
  src/lib/rng.ts  src/lib/distributions.ts  src/lib/katex-options.ts
  src/lib/stats/{linalg,ols}.ts + one file per family added by batches (correlation.ts, means.ts, ranks.ts, categorical.ts, multiple.ts, causal.ts, …)
  src/lib/tree/{graph,layout}.ts
  src/lib/search/{normalize,concepts,index}.ts
  src/lib/sandbox/verdict.ts
  src/lib/{route,playback}.ts  src/lib/state/atlas-store.ts
  src/components/canvas/{AtlasCanvas.tsx,AtlasNode.tsx,Probe.tsx}
  src/components/trail/Trail.tsx
  src/components/drawer/{MethodDrawer.tsx,Formula.tsx,ComingSoonCard.tsx}
  src/components/sandbox/{SandboxPanel.tsx,charts/*.tsx}
  src/components/palette/CommandPalette.tsx
  src/components/shell/{Header,Hero,AboutPanel,Footer,ThemeToggle}.tsx
  scripts/{check-content,check-formulas,check-python,check-links,snapshot-repos,check-batch}.ts
  scripts/lib/load-content.ts     # loads PACKS + all details for scripts (tsx)
  scripts/py/{reference.py,snippet_runner.py}
  tests/** (vitest)  tests/setup.ts  tests/fixtures/{stats-inputs.json,stats-reference.json,scenarios.json,scenarios-heldout.json}
  e2e/{atlas.spec.ts,live.spec.ts}
```

## Shared Types (`src/content/types.ts`, Task 2; every later task uses these names)

```ts
export type QuestionId = 'q01'|'q02'|'q03'|'q04'|'q05'|'q06'|'q07'|'q08'|'q09'|'q10'|'q11'|'q12';
export type ProbeKind = 'bell'|'lopsided'|'extremes'|'no-extremes'|'straight'|'curved'|'two-groups'|'many-groups'
  |'paired'|'separate'|'trend'|'seasonal'|'flat'|'many-zeros'|'clumped'|'scattered'|'before-after-control'|'before-after-only';
export interface TreeNode { id: string; kind: 'question'|'decision'|'answer'; label: string; detail?: string;
  probe?: ProbeKind; children: string[] }            // child = node id, or `m:<methodId>` for a method leaf
export interface MethodStub { id: string; name: string; aliases: string[]; question: QuestionId; summary: string;
  triggers: string[]; source: 'brief'|'research' }
export interface QuestionPack { id: QuestionId; title: string; question: string; icon: string /* lucide name */;
  nodes: TreeNode[]; methods: MethodStub[] }           // nodes[0] is the question node, id === pack id
export type Params = Record<string, number>;
export type ChartData =
  | { type: 'scatter'; points: [number, number][]; fit?: [number, number][] }
  | { type: 'groups'; groups: { label: string; values: number[] }[] }
  | { type: 'line'; series: { label: string; points: [number, number][] }[]; marker?: number }
  | { type: 'bars'; bars: { label: string; value: number }[] }
  | { type: 'steps'; series: { label: string; points: [number, number][] }[] }
  | { type: 'table'; header: string[]; rows: string[][] }
  | { type: 'graph'; nodes: { id: string; x: number; y: number; size: number }[]; edges: [string, string][] };
export interface Outputs { values: Record<string, number>; chart?: ChartData }
export interface SliderSpec { key: string; label: string; min: number; max: number; step: number; default: number }
export interface SandboxSpec { kind: string; mode: 'real'|'illustrative'; params: SliderSpec[]; headline: string /* key in values */;
  labels: Record<string, string>; compute: (p: Params, rng: Rng) => Outputs }
export interface VerdictRule { when: string; metric: string; op: 'lt'|'lte'|'gt'|'gte'|'between'|'abs-gte'|'abs-lt';
  value: number | [number, number]; means: string }
export type RealWorldExample =
  | { kind: 'case'; org: string; question: string; whatTheyDid: string; outcome?: string; sourceTitle: string; sourceUrl: string; year: number }
  | { kind: 'typical'; question: string; whatTheyDid: string };
export interface RepoRef { fullName: string; role: 'implements'|'business-example'; module?: string; note?: string }
export interface KeyPaper { title: string; authors: string; year: number; url: string }
export interface MethodDetail { id: string; analogy: string;
  formula: { latex: string; symbols: Record<string, string>; substituted?: (o: Outputs, p: Params) => string };
  howToUse: { inputs: string[]; steps: string[] }; keyMetrics: { name: string; range: string; meaning: string }[];
  benefits: string[]; interpretingResults: { rules: VerdictRule[]; answerTheQuestion: string; nextAction: string };
  watchOutFor: string[]; python: { snippet: string; packages: string[] };
  realWorldExamples: RealWorldExample[]; repos: RepoRef[]; keyPaper?: KeyPaper; sandbox: SandboxSpec }
export interface Rng { next(): number; normal(mean?: number, sd?: number): number; gamma(shape: number): number; beta(a: number, b: number): number }
```

## Content Batch Procedure (Tasks 17–21 and 25–41 follow this; each lists only its batch id and extras)

For every method in the batch (`methods.json` where `batch === <id>`):

1. **Research.** Use the web-research tools (Firecrawl, anysearch) and `gh`. Every URL must be copied from a tool result.
   - Find 1–2 `case` examples (company blog, case study, talk or paper) whose page says the organisation used this method.
   - If none turns up after 3 searches, write one `typical` example instead.
   - For repos: build a candidate list from `gh search repos "<method>" --sort stars --limit 10 --json fullName,stargazersCount,description` plus known libraries (scikit-learn, statsmodels, scipy, lifelines, linearmodels, pyod, causalml, econml, dowhy, prophet, sktime, networkx, gensim and similar). Keep only repos whose README or docs show the method (note the `module`). Pick the 1–3 with the most stars.
   - For `source: 'research'` methods, copy `keyPaper` from the research candidates JSON (its `paper` field). `delta-method` and `llm-annotation` may have `repos: []`.
2. **Write** `src/content/<q>/methods/<id>.ts`, a default export `MethodDetail`, and add it to `src/content/<q>/details.ts`.
   - Each Python snippet makes its own sample data with `numpy.random.default_rng(42)`, prints its results and draws no plots.
   - Formulas mark each legend symbol as `\sym{key}{tex}`.
3. **Sandbox.** Decide `real` or `illustrative` by the Global Constraints rule. For a real one:
   - Add the function to `src/lib/stats/<family>.ts`.
   - Add a case to `scripts/py/reference.py` that names the exact scipy, statsmodels or sklearn call.
   - Run `npm run ref:stats`.
   - Add `tests/stats/<family>.test.ts` assertions: statistics to a relative 1e-6, p-values to an absolute 1e-4.
4. **Repos:** run `npm run snapshot:repos`.
5. **Check:** run `npm run check:batch -- <batchId>`. Expected: `PASS <batchId>: content, formulas, python, links, sandbox`. Then run `npm run typecheck && npm test`. Both must pass.
6. **When it's the last batch of a question** (marked ★): run `npm run build`, then publish (Task 24, step 2), then update graphify. Save any solved gotcha to agentmemory.

### Reference calls for the first-slice methods (Task 17–21 implementers copy these into `reference.py`)

| Method id | Python reference (inputs from `tests/fixtures/stats-inputs.json`) |
|---|---|
| pearson, spearman | `stats.pearsonr(x,y)`, `stats.spearmanr(x,y)` |
| kendall | `stats.kendalltau(x,y, method='asymptotic')` (tau-b) |
| one-sample / two-sample / welchs / paired t | `ttest_1samp(a, mu)`, `ttest_ind(a,b,equal_var=True)`, `ttest_ind(a,b,equal_var=False)`, `ttest_rel(a,b)` |
| anova, levenes-test, f-test | `f_oneway(*g)`, `levene(*g, center='median')`, F = var(a,ddof=1)/var(b,ddof=1) with p = 2·min(f.cdf, f.sf) |
| mann-whitney-u-test | `mannwhitneyu(a,b, alternative='two-sided', method='asymptotic', use_continuity=True)` |
| wilcoxon-signed-rank | `wilcoxon(d, zero_method='wilcox', correction=False, method='approx')` |
| kruskal-wallis, friedman-test, moods-median-test, sign-test | `kruskal(*g)`, `friedmanchisquare(*g)`, `median_test(*g)`, `binomtest(k, n, 0.5)` |
| chi-square, g-test | `chi2_contingency(t, correction=False)`; the same with `lambda_='log-likelihood'` |
| fisher-exact, mcnemar, cochrans-q-test, mantel-haenszel | `fisher_exact(t)`; statsmodels `mcnemar(t, exact=False, correction=True)`, `cochrans_q(x)`, `StratifiedTable(ts).test_null_odds(correction=True)` |
| bonferroni, benjamini-hochberg | statsmodels `multipletests(p, method='bonferroni' / 'fdr_bh')` |
| fisher-combined-p, stouffer-z | `combine_pvalues(p, method='fisher' / 'stouffer')` |
| bayesian-ab-test | P(B>A) exact (Evan Miller closed form) vs `quad` integration of beta densities |
| difference-in-differences | statsmodels OLS `y ~ treat + post + treat:post`, non-robust SE: the coefficient and p for `treat:post` |
| interrupted-time-series | statsmodels OLS `y ~ t + post + t_since`: the level change (`post`) and slope change (`t_since`) with their p |

---

## Phase 1: Foundation and first slice

### Task 1: Scaffold the app and the check tooling

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json` (with the path alias `@/*` → `src/*`), `postcss.config.mjs`, `vitest.config.ts`, `tests/setup.ts`, `playwright.config.ts`, `.gitignore`, `requirements-check.txt`, `src/app/{layout.tsx,page.tsx,globals.css}`, `tests/smoke.test.ts`
- Test: `tests/smoke.test.ts`

**Interfaces:** Produces these npm scripts: `dev`, `build` (`next build`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `e2e` (`playwright test`), `ref:stats` (`.venv/bin/python -I scripts/py/reference.py`), and `check:content|formulas|python|links|batch` plus `snapshot:repos` (all `tsx scripts/<name>.ts`).

- [ ] **Step 1:** Write `tests/smoke.test.ts`: `expect(1 + 1).toBe(2)` and `expect((await import('@/app/page')).default).toBeTypeOf('function')`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (no package.json yet, or page missing).
- [ ] **Step 3:** Run `npx create-next-app@16.5` with TypeScript, Tailwind, App Router, `src/` and no ESLint prompt. Then pin the versions with `-E`. Then add vitest, jsdom, @testing-library/react, tsx, @playwright/test, @axe-core/playwright, @xyflow/react, @dagrejs/dagre, katex, motion and lucide-react.
  - Config: `next.config.ts` = `{ output: 'export', images: { unoptimized: true }, reactStrictMode: true }`. Vitest's default environment is `node`. Component tests opt in with `// @vitest-environment jsdom`. `tests/setup.ts` stubs `ResizeObserver` and `matchMedia`.
  - Playwright: projects `desktop` (1440×900) and `phone` (390×844). `webServer`: `python3 -m http.server 4173 --directory out`, `baseURL` `http://localhost:4173`.
  - `requirements-check.txt`: numpy, pandas, scipy, statsmodels, scikit-learn.
  - Run `uv venv --python 3.14 .venv && uv pip install --python .venv/bin/python -r requirements-check.txt`.
- [ ] **Step 4:** Run `npm test && npm run build && npm run typecheck`. Expected: PASS, and `out/index.html` exists.
- [ ] **Step 5:** Leave uncommitted.

### Task 2: Content types, method checklist and validator

**Files:** Create `src/content/types.ts` (verbatim from Shared Types), `src/content/checklist.json` (a copy of the plan appendix), `src/content/validate.ts`, `src/content/index.ts` (with `PACKS = []` for now), `scripts/lib/load-content.ts` and `scripts/check-content.ts`. Test: `tests/content/validate.test.ts`.

**Interfaces:**
- Produces `validatePacks(packs: QuestionPack[], checklist: Checklist): string[]`, where an empty array means valid.
- Produces `validateDetails(packs, details: Record<string, MethodDetail>, snapshot: RepoSnapshot, opts: { batch?: string; question?: QuestionId; full: boolean }): string[]`.
- Produces `type Checklist = { questions: {id,title,question}[]; methods: {id,name,question,group,batch,source,alsoUnder?:QuestionId[]}[] }` and `type RepoSnapshot = { checkedAt: string; repos: Record<string,{stars:number;url:string;description:string|null}> }`.
- Produces `loadDetails(q: QuestionId): Promise<Record<string, MethodDetail>>`, with one `import()` per question.
- Produces the CLI `check:content [--question qNN|--batch id] [--full]`, which exits 1 and prints each error.

- [ ] **Step 1: Write failing tests** in `tests/content/validate.test.ts`, using tiny fixture packs built inside the test:
  - A pack missing a checklist method → error contains `missing method <id>`.
  - A decision with 8 children → `too many children`.
  - A method only reachable 6 edges below its question → `depth`.
  - An unreachable stub → `unreachable`.
  - In details: `howToUse.steps.length === 5` → `steps`; `benefits.length === 2` → `benefits`; `sandbox.params.length === 3` → `sliders`.
  - A `case` example with an empty `sourceUrl` → `sourceUrl`; a repo absent from the snapshot → `snapshot`.
  - A `source: 'research'` method without `keyPaper` → `keyPaper`.
  - `full: true` with a batch method lacking a detail → `no detail`.
  - A valid fixture → `[]`.
- [ ] **Step 2:** Run `npx vitest run tests/content`. Expected: FAIL (`validatePacks` not defined).
- [ ] **Step 3:** Implement the rules exactly as the tests and Global Constraints state them. The limits: steps 3–4, benefits 3–4, watchOutFor 2–4, examples 1–2, repos 1–3 (0 allowed only for `delta-method` and `llm-annotation`), sliders 4–5, rules ≥2, triggers ≥3, aliases ≥1, and a summary of one sentence of at most 35 words.
- [ ] **Step 4:** Run `npx vitest run tests/content && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Task 3: Seeded random numbers and distribution functions

**Files:** Create `src/lib/rng.ts`, `src/lib/distributions.ts`, `scripts/py/reference.py`, `tests/fixtures/stats-inputs.json` and `tests/fixtures/stats-reference.json` (generated). Test: `tests/stats/core.test.ts`.

**Interfaces:** Produces `createRng(seed = 42): Rng`, plus `normalCdf(z)`, `tCdf(t, df)`, `chi2Sf(x, df)`, `fSf(x, d1, d2)`, `betaInc(a, b, x)` (regularized), `gammaInc(a, x)` (regularized lower) and `logGamma(x)`.

- [ ] **Step 1: Write failing tests:**
  - `normalCdf(1.96)` ≈ 0.9750021048517795 (8 dp)
  - `tCdf(2, 10)` ≈ 0.9633059826146299 (8 dp)
  - `chi2Sf(3.84, 1)` ≈ 0.050043521248705085 (8 dp)
  - `fSf(4, 2, 10)` ≈ 0.052922149401344654 (8 dp)
  - `betaInc(2, 3, 0.4)` ≈ 0.5248 (10 dp)
  - `gammaInc(2, 1.5)` ≈ 0.4421745996289252 (8 dp)
  - Two `createRng(42)` give identical first 5 `next()` values. `createRng(42).next()` ≠ `createRng(7).next()`. The mean of 20,000 `normal()` draws is within 0.03 of 0.
- [ ] **Step 2:** Run `npx vitest run tests/stats/core.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - `rng`: mulberry32 for uniform draws, Box–Muller for `normal`, Marsaglia–Tsang for `gamma`, and `beta` from two gammas.
  - `logGamma`: Lanczos (g = 7, 9 coefficients).
  - `betaInc`: the Lentz continued fraction (`betacf`).
  - `gammaInc`: a series for x < a + 1, otherwise a continued fraction.
  - `normalCdf`: via `erfc`, accurate to 1e-12.
  - `tCdf`, `chi2Sf` and `fSf`: built from `betaInc` and `gammaInc`.
  - `reference.py` reads `stats-inputs.json`, runs the registered cases (start with an empty `CASES = {}` list plus these distribution checks) and writes `stats-reference.json`.
- [ ] **Step 4:** Run `npm run ref:stats && npx vitest run tests/stats/core.test.ts`. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Task 4: Least squares core (OLS)

**Files:** Create `src/lib/stats/linalg.ts` and `src/lib/stats/ols.ts`. Test: `tests/stats/ols.test.ts`.

**Interfaces:** Produces `ols(X: number[][], y: number[], names: string[]): { coef: Record<string,number>; se: Record<string,number>; t: Record<string,number>; p: Record<string,number>; r2: number; df: number }`. X includes the intercept column, which the caller adds.

- [ ] **Step 1: Write a failing test.** Use x = [1,2,3,4,5] and y = [2.1,3.9,6.2,7.8,10.1], with an intercept. Expect:
  - coef ≈ {const 0.05, x 1.99} (10 dp)
  - se ≈ {const 0.1980740602232738, x 0.05972157622389622} (8 dp)
  - r2 ≈ 0.9973053289009771 (10 dp)
  - p.x ≈ 5.941539111755294e-05 (abs 1e-8)
  - A rank-deficient X (two identical columns) throws `/singular/`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement with Householder QR (no normal equations). SE = sqrt(diag(σ²(XᵀX)⁻¹)), and two-sided p comes from `tCdf`.
- [ ] **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Task 5: Tree graph helpers

**Files:** Create `src/lib/tree/graph.ts`. Test: `tests/tree/graph.test.ts`.

**Interfaces:**
- Produces `buildGraph(packs: QuestionPack[]): AtlasGraph`, where `AtlasGraph = { nodes: Map<string, GraphNode>; parents: Map<string,string[]> }` and `GraphNode = Omit<TreeNode,'kind'> & { kind: TreeNode['kind'] | 'root' | 'method'; source?: 'brief'|'research' }`. A `GraphNode` is one of:
  - a `TreeNode`;
  - the synthetic root `{id:'root',kind:'root',label:'What do you want to find out?',children:[q01..q12]}`;
  - a method leaf `{id:'m:<id>',kind:'method',label:name,source,children:[]}`.
- Produces `pathsTo(g, nodeId): string[][]` (root first), `canonicalPath(g, idOrMethodId): string[]` (the first path in pack order q01→q12, then child order) and `childrenOf(g, id): string[]`.

- [ ] **Step 1: Write failing tests** on a fixture with 2 packs, where method `kriging` is under both. Expect:
  - `canonicalPath(g,'kriging')` = `['root','q04', …, 'm:kriging']`
  - `pathsTo(g,'m:kriging').length === 2`
  - `canonicalPath(g,'unknown')` = `[]`
  - `childrenOf(g,'root').length === 2`
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement. A method id passed without its `m:` prefix resolves to `m:<id>`.
- [ ] **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Tasks 6–8: The whole tree and all method stubs (Task 6: q01–q04; Task 7: q05–q08; Task 8: q09–q12)

**Files:** Create `src/content/qNN/pack.ts` for the task's 4 questions, and register them in `PACKS` in `src/content/index.ts` in order. Test: `npm run check:content -- --question qNN` for each.

**Interfaces:** Consumes `QuestionPack` and `TreeNode`. Produces node ids that later tasks rely on:
- The question node id equals the pack id (`q06`).
- **Task 7 must use exactly these q06 ids:**
  - `q06` → `q06-ab-test` ("Could you run an A/B test?") → `q06-ab-test-no` → `q06-before-after` ("Do you have numbers from before and after the change?") → `q06-before-after-yes` → `q06-comparison-group` ("Is there a group that didn't get the change?").
  - Its answers: `q06-comparison-group-yes` → `m:difference-in-differences`, and `q06-comparison-group-no` → `m:interrupted-time-series`.
- Spearman's canonical path must exist in q03 (Task 6).

Each pack needs:
- A title and question (from `checklist.json`) and a lucide icon name.
- Decision nodes asking one plain-English question each. Answers are plain words, and a `probe` where the choice is about data shape.
- A stub for every method of the question: an id from the checklist, 1–3 aliases, a summary sentence, and 3–6 triggers written as phrases an everyday person would type.

Steps:
- [ ] **Step 1:** Run `npm run check:content -- --question <each>`. Expected: FAIL (`missing method …`).
- [ ] **Step 2:** Write the packs.
- [ ] **Step 3:** Run `npm run check:content -- --question <each>`. Expected: PASS. After Task 8, run `npm run check:content`. Expected: PASS for all 240.
- [ ] **Step 4:** Leave uncommitted.

### Task 9: Search engine and the 20 example scenarios

**Files:** Create `src/lib/search/{normalize,concepts,index}.ts` and `tests/fixtures/scenarios.json`. Test: `tests/search/search.test.ts`.

**Interfaces:**
- Produces `buildIndex(packs: QuestionPack[]): SearchIndex`.
- Produces `search(query: string, index: SearchIndex, limit = 5): SearchResult[]`, where `SearchResult = { kind: 'method'|'node'; id: string; score: number; path: string[] }`. `path` is the canonical path.
- Produces `CONCEPTS: Record<string, string[]>`, mapping each concept id to its everyday phrases.

Pinned scoring:
- Name or alias, after normalising: equal +50; contained in the query +20.
- Each trigger phrase fully contained: +8 (at most 3 count).
- Each concept shared between query and method: +3.
- Each shared non-stopword token: +1 (at most 6).
- Normalising: lowercase, strip punctuation, drop stopwords, and a light stemmer that strips `ing|ed|es|s|ly`, keeping at least 3 letters.
- **Ambiguity rule:** if the top 2 method results have a deepest common node of kind `decision`, and `score2 ≥ 0.85 × score1`, put `{kind:'node', id:<that decision>, score:score1+0.01}` first.

- [ ] **Step 1: Write failing tests:**
  - **Scenarios.** `scenarios.json` has exactly 20 items `{id, text, expect}`, with at least one per question (`expect` is a method id, or `{stopAt, methods}`). The first is `{id:'checkout-button', text:"I changed my app's checkout button and want to know if sales actually went up without an A/B test", expect:{stopAt:'q06-comparison-group', methods:['difference-in-differences','interrupted-time-series']}}`. It also includes `two-ads` (expect `bayesian-ab-test`) and `price-and-demand` (expect `spearman`).
  - With `idx = buildIndex(PACKS)`: for each scenario, `search(text, idx)[0]` is the expected method. For the checkout case, `[0]` is node `q06-comparison-group`, and `{[1].id,[2].id}` equals the two methods.
  - `search(q, idx)` returns `[]` without throwing for `''`, `'the a of'`, `'zzqx'` and `'x'.repeat(500)`.
  - `search('spearmans rho', idx)[0].id === 'spearman'`.
- [ ] **Step 2:** Run `npx vitest run tests/search`. Expected: FAIL.
- [ ] **Step 3:** Implement the pinned scoring. Tune `CONCEPTS` and stub triggers (in the packs) until every scenario passes. Never special-case a scenario id.
- [ ] **Step 4:** Run `npx vitest run tests/search && npm run check:content`. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Task 10: Held-out rewordings (written by a separate agent)

**Files:** Create `tests/fixtures/scenarios-heldout.json`. Test: `tests/search/heldout.test.ts`.

- [ ] **Step 1:** The controller dispatches a fresh agent that may read only `tests/fixtures/scenarios.json`, not `src/`. It writes 40 rewordings `{text, expect}`, 2 per scenario, in everyday language with no method names.
- [ ] **Step 2:** Write a test: at least 36 of 40 items (≥ 90%) have `expect` among the top 3 results' method ids. For the checkout rewordings, a node result at `[0]` with both methods in the top 3 counts as a pass.
- [ ] **Step 3:** Run `npx vitest run tests/search/heldout.test.ts`. If it fails, improve `CONCEPTS` and triggers only. Never edit the held-out file. Expected: PASS.
- [ ] **Step 4:** Leave uncommitted.

### Task 11: Canvas layout and the tree canvas

**Files:** Create `src/lib/tree/layout.ts` and `src/components/canvas/{AtlasCanvas,AtlasNode,Probe}.tsx`. Tests: `tests/tree/layout.test.ts` and `tests/ui/canvas.test.tsx`.

**Interfaces:**
- Consumes `AtlasGraph`.
- Produces `layoutVisible(g, openPath: string[]): { nodes: LaidOutNode[]; edges: { id: string; source: string; target: string; state: NodeState }[] }`, where `LaidOutNode = { id; kind; label; probe?; x; y; width; height; state: NodeState }` and `NodeState = 'active'|'open'|'dim'|'normal'`.
- Produces the `<AtlasCanvas openPath onOpen(id) />` component.
- Each node renders `data-testid="node-<id>"` and `data-state`.

Pinned values:
- Visible: root, all 12 questions, and the children of every node on `openPath`.
- State: on `openPath` → `active`. Children of the last `openPath` node → `open`. Everything else → `dim` when `openPath.length > 1`, else `normal`.
- dagre: `rankdir LR`, `nodesep 20`, `ranksep 90`.
- Node sizes: root 240×72, question 260×64, decision 240×56, answer 220×48 (96 with a probe), method 220×52.
- `dim` renders at 25% opacity.
- Method nodes with `source: 'research'` show a small "New research" badge.
- Camera: `fitView` on the `active`+`open` nodes with duration 300, or 0 under reduced motion.
- Keyboard: Tab focuses nodes, arrow keys move between siblings and parent/child, Enter opens.

- [ ] **Step 1: Write failing tests:**
  - `layoutVisible(g, ['root'])` gives 13 nodes, all `normal`.
  - With `['root','q06']`: q06 is `active`, its children are `open`, and q01 is `dim`.
  - Every x is unique per rank, and root.x < q06.x.
  - Canvas test: rendering with `openPath ['root','q06']` shows `node-q06` with `data-state="active"`, and pressing Enter on a focused child calls `onOpen` with its id.
  - `<Probe kind="bell" />` renders an `svg` with an `aria-label`.
  - A method node built from a `source:'research'` stub contains the text "New research".
- [ ] **Step 2:** Run `npx vitest run tests/tree/layout.test.ts tests/ui/canvas.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement. Follow the `react-flow` skill's rules: module-level `nodeTypes`, and static `width`/`height` on nodes.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Task 12: App state, the trail, hash routes and path playback

**Files:** Create `src/lib/state/atlas-store.ts`, `src/lib/route.ts`, `src/lib/playback.ts` and `src/components/trail/Trail.tsx`. Tests: `tests/ui/route.test.ts`, `tests/ui/playback.test.ts` and `tests/ui/trail.test.tsx`.

**Interfaces:**
- Produces `parseHash(h: string): { kind:'method'|'node'; id: string } | null`, which also returns null for unknown ids when it is given the graph as `parseHash(h, g)`.
- Produces `toHash(t): string` (`#/m/<id>` or `#/n/<id>`) and `playbackFrames(path: string[]): string[][]` (the prefixes of length 1..n).
- Produces `runPlayback(frames, stepMs, onFrame, signal: AbortSignal): Promise<void>`.
- Produces `useAtlas()` from `atlas-store.ts` (with `useSyncExternalStore`): state `{ openPath: string[]; drawerMethodId: string|null; paletteOpen: boolean; playing: boolean }`, and actions `openNode(id)`, `goTo(path)`, `openMethod(methodId, path?)`, `closeDrawer()`, `setPalette(open)`, `play(path)`.
- Produces `<Trail path onJump(index) />`, which reads the answers as one sentence joined by " → ", with the method name in bold.

- [ ] **Step 1: Write failing tests:**
  - `parseHash('#/m/spearman', g)` = `{kind:'method',id:'spearman'}`.
  - `parseHash` returns null for `'#/m/nope'`, `'#/x/1'`, `'#/m/'` and `''`.
  - `toHash({kind:'node',id:'q06'}) === '#/n/q06'`.
  - `playbackFrames(['root','q06','q06-ab-test'])` has length 3, with the last frame equal to the input.
  - `runPlayback` with stepMs 0 calls `onFrame` 3 times. Aborting after the first frame stops it.
  - The Trail renders "You want to prove cause" style labels from node labels, and clicking item 1 calls `onJump(1)`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - `openNode` keeps the path up to the clicked node's parent, then appends the node.
  - `openMethod` sets the path to `canonicalPath` when no path is given.
  - Path or drawer changes write `location.hash`. On load, a valid hash runs `play` and an invalid one is ignored.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Task 13: Method drawer, formula, sandbox panel and verdict

**Files:** Create `src/lib/katex-options.ts`, `src/lib/sandbox/verdict.ts`, `src/components/drawer/{MethodDrawer,Formula,ComingSoonCard}.tsx` and `src/components/sandbox/{SandboxPanel.tsx,charts/*.tsx}`. Tests: `tests/sandbox/verdict.test.ts`, `tests/ui/drawer.test.tsx` and `tests/sandbox/extremes.test.ts`.

**Interfaces:**
- Produces `KATEX_OPTIONS = { throwOnError: true, output: 'htmlAndMathml', trust: (c) => c.command === '\\htmlData', strict: false, macros: { '\\sym': '\\htmlData{sym=#1}{#2}' } }`.
- Produces `pickVerdict(rules: VerdictRule[], o: Outputs): VerdictRule | null` (the first rule that matches) and `bannerText(spec: SandboxSpec, o: Outputs, rule: VerdictRule | null): string`. The format is `"<labels[headline]> = <value to 2 sf> → <rule.means>"`. If the headline value isn't finite, or no rule matches, it returns `"Not enough variation to tell yet"`.
- Produces the `<MethodDrawer methodId />` component. It loads details through `loadDetails`. It renders the 12 sections in design §4 order, with sticky tabs.
  - For a stub (no detail), it renders `<ComingSoonCard>` with the text "Full guide coming", the summary and the triggers.
  - An `illustrative` sandbox always shows the badge "Illustrative: simulated numbers, not computed by this method".
  - A `typical` example shows "Typical use (illustrative)".
  - `repos: []` shows "No widely used implementation found".
  - Repo stars come from the snapshot, with "checked <date>".
  - Research methods show "New research".

- [ ] **Step 1: Write failing tests:**
  - `pickVerdict`: one test per operator (`between` [0.3,0.7] matches 0.5; `abs-gte` 0.5 matches -0.6), plus no match → null.
  - `bannerText` with `{values:{rho:0.8571}}` and a rule meaning "strong upward trend" → `"ρ = 0.86 → strong upward trend"` (`labels.rho = 'ρ'`). With `NaN` → `"Not enough variation to tell yet"`.
  - Drawer: a fixture detail with `mode:'illustrative'` shows the badge text. A stub shows "Full guide coming". Hovering a `[data-sym="rho"]` element adds `data-active` to the legend row `rho`.
  - `extremes.test.ts`: for every loaded detail, call `compute` at each slider's min and max with `createRng(42)`. `bannerText` must never contain "NaN" or "Infinity", and no exception may be thrown.
- [ ] **Step 2:** Run `npx vitest run tests/sandbox tests/ui/drawer.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - Sliders recompute synchronously in the same frame. Non-finite values render as "—".
  - Charts are plain SVG for each `ChartData` type (follow the `dataviz` skill).
  - Python has a copy button.
  - The drawer is a right panel at 1440 px and a full-height sheet at 390 px, with a focus trap.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Task 14: Cmd+K bar

**Files:** Create `src/components/palette/CommandPalette.tsx`. Test: `tests/ui/palette.test.tsx`.

**Interfaces:** Consumes `search`, `useAtlas` and `runPlayback`. Produces a palette that opens on ⌘K or Ctrl+K and on the header's search button. It lists results with breadcrumb paths. Enter plays the first result.
- A `node` result stops there. For `q06-comparison-group`, the verdict text from Global Constraints shows under the canvas trail.
- No results shows "No match yet: describe what you want to find out" and the 12 questions.

- [ ] **Step 1: Write failing tests:**
  - Ctrl+K opens the palette (`role="dialog"`).
  - Typing the checkout scenario and pressing Enter sets `openPath` to end in `q06-comparison-group`.
  - Typing "zzqx" shows the no-match text.
  - Esc with the palette and drawer both open closes the palette only. A second Esc closes the drawer, and focus returns to the node that opened it.
- [ ] **Step 2:** Run `npx vitest run tests/ui/palette.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the test again. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Task 15: Visual identity, landing page and credit

**Files:** Create `src/components/shell/{Header,Hero,AboutPanel,Footer,ThemeToggle}.tsx`. Modify `src/app/{page.tsx,layout.tsx,globals.css}`. Test: `e2e/atlas.spec.ts` (the `landing` and `a11y` tests).

**Interfaces:** `page.tsx` composes Header (title, Cmd+K button, theme toggle, ⓘ), Hero ("What do you want to find out?" and 3 Try chips), AtlasCanvas with the minimap and zoom controls, Trail, MethodDrawer, CommandPalette and Footer.
- The Try chips play scenarios `checkout-button`, `two-ads` and `price-and-demand`.
- The theme follows the system setting, and the toggle overrides it with `data-theme`.
- The Footer and the AboutPanel both show "Built by Tony Pham".

- [ ] **Step 1:** Run the `frontend-design` and `frontend-design-direction` skills. Write the colour and type tokens as CSS variables for light and dark in `globals.css`, with one colour per question. Avoid any default React Flow look.
- [ ] **Step 2: Write failing E2E tests** in `e2e/atlas.spec.ts`:
  - `landing`: `node-root` and 12 `node-q*` are visible, 3 chips are visible, and the footer has the text "Built by Tony Pham".
  - `a11y`: AxeBuilder finds 0 `serious` or `critical` violations on the landing page and with the drawer open on `#/m/spearman`.
- [ ] **Step 3:** Run `npm run build && npx playwright test -g "landing|a11y"`. Expected: FAIL.
- [ ] **Step 4:** Implement. Screenshot both viewports in light and dark, and review them against the anti-goals ("generic look", "wall of text").
- [ ] **Step 5:** Run `npm run build && npx playwright test -g "landing|a11y"`. Expected: PASS. Then build a graph of `src` with graphify, and save the token decisions to agentmemory.
- [ ] **Step 6:** Leave uncommitted.

### Task 16: Content check tools

**Files:** Create `scripts/{check-formulas,check-python,check-links,snapshot-repos,check-batch}.ts`, `scripts/py/snippet_runner.py` and `src/content/repos.snapshot.json` (`{checkedAt:"", repos:{}}`). Test: `tests/tools/*.test.ts`. The tools export pure helpers, and those helpers are what the tests exercise.

**Interfaces:**
- `check-formulas`: every `formula.latex`, and `substituted(defaultOutputs)` where present, renders with `KATEX_OPTIONS`. Every `symbols` key appears as `\sym{key}`.
- `check-python`:
  - Every snippet must parse (`ast.parse`).
  - If its imports are all within stdlib ∪ {numpy, pandas, scipy, statsmodels, sklearn}, it runs with `.venv/bin/python -I`, a 20 s timeout and `MPLBACKEND=Agg`. Otherwise every non-stdlib import must map to a listed package (map: sklearn → scikit-learn, otherwise the name with `_` → `-`), and every package must return HTTP 200 from `https://pypi.org/pypi/<name>/json`.
- `check-links`: HEAD, with a GET fallback on 403/405/400. It passes on a final 200–399. Timeout 15 s, concurrency 6, one retry. It covers example `sourceUrl`s, `keyPaper.url`s and snapshot repo URLs.
- `snapshot-repos`: for each `repos[].fullName`, runs `gh api repos/<name>` and writes `{stars, url, description}` with `checkedAt` set to today's ISO date. It never removes entries that are still in use.
- `check-batch -- <batchId> [--only id,id]`: runs the content check (`--batch <id> --full`), formulas, python, links (all for that batch, or only the listed ids) and `vitest run tests/stats tests/sandbox`. It prints `PASS <batchId>: content, formulas, python, links, sandbox`, or the failures with exit 1.

- [ ] **Step 1: Write failing tests:**
  - `katexErrors('\\frac{1}{')` has 1 error.
  - `missingSymbols('\\sym{rho}{\\rho}', {rho:'', n:''})` = `['n']`.
  - `classifySnippet('import numpy as np\nfrom sklearn.linear_model import Ridge')` = `'run'`.
  - `classifySnippet('import lifelines')` = `'listed'`.
  - `importToPackage('sklearn')` = `'scikit-learn'`.
  - `isPass(301) && isPass(200) && !isPass(404)`.
- [ ] **Step 2:** Run `npx vitest run tests/tools`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Leave uncommitted.

### Tasks 17–21: First-slice content batches (follow the Content Batch Procedure)

| Task | Batch | Extra requirements |
|---|---|---|
| 17 | **q03 flagship:** `pearson`, `spearman`, `kendall` only (`check:batch -- q03a --only pearson,spearman,kendall`) | Real sandboxes with sliders: trend strength, noise, number of points, add an extreme point. The Spearman banner wording matches the brief ("strong upward trend: as X rises, Y keeps rising"). Formulas use `substituted`. |
| 18 | q06a | The DiD and ITS sandboxes are real (reference calls in the table). The ITS slider set includes "level jump" and "slope change". |
| 19 | q06b ★ | `e-value` is real (closed form). The rest follow the rule. Then republish. |
| 20 | q02a, then q02b | The 4 t-tests, ANOVA, F-test, Levene, MWU, Wilcoxon, Kruskal-Wallis, Friedman, Mood, sign test, chi-square, G-test, Fisher, McNemar, Cochran's Q and Mantel-Haenszel are all real. |
| 21 | q02c ★ | Bonferroni, BH, Fisher-combined, Stouffer, Bayesian A/B (exact closed form) and SPRT are real. `delta-method` has `repos: []` unless the rule finds one. |

Task 19's ★ republish happens only after Task 24 has done the first publish. Before that, a ★ means "build only".

### Task 22: First-slice browser check

**Files:** Modify `e2e/atlas.spec.ts`.

- [ ] **Step 1: Write the tests** (both projects):
  - `walk-spearman`: click through `canonicalPath(buildGraph(PACKS),'spearman')`, one `node-<id>` at a time. The drawer heading is "Spearman's rank correlation". Moving the first slider changes the headline value and the banner text.
  - `checkout`: press Ctrl+K, type the checkout scenario and press Enter. `node-q06-comparison-group` has `data-state="active"`, and `node-m:difference-in-differences` and `node-m:interrupted-time-series` have `data-state="open"`. The checkout verdict text is visible.
  - `deep-link`: `/#/m/difference-in-differences` shows the DiD drawer.
  - `reduced-motion`: under `emulateMedia({reducedMotion:'reduce'})`, `walk-spearman` passes.
  - `phone-esc` (phone only): the Esc order from Review Focus item 5.
  - `console`: across all tests, no `console.error` and no page errors.
- [ ] **Step 2:** Run `npm run build && npm run e2e`. Expected: PASS, all tests in both projects. Fix the code, not the tests, when a test reveals a gap.
- [ ] **Step 3:** Update graphify. Leave uncommitted.

### Task 23: Full check before the first publish

- [ ] **Step 1:** Run `npm run typecheck && npm test && npm run check:content && npm run build && npm run e2e`. Expected: all pass. `check:content` (structural) passes for all 240 methods, and `--full` passes for q02, q06 and the 3 correlation methods.
- [ ] **Step 2:** Run `find out -type f | wc -l` (must be under 20,000) and `find out -size +25M` (must print nothing).

### Task 24: Publish the first slice and check the live frame

**Files:** Create `e2e/live.spec.ts`.

- [ ] **Step 1:** Read `../../acp/panel.js` to learn how the "Edit with AI" panel frames the demo (the iframe selector). Write `live.spec.ts`: with `BASE_URL` set to the live link, the frame contains a visible `node-root`, and Ctrl+K inside the frame opens the palette.
- [ ] **Step 2:** Publish: `d="$(mktemp -d)" && gh repo clone tonydata22au/tonypham-prototypes-deploy "$d" && "$d/scripts/publish" analysis-atlas "$PWD/out"`. Expected: a line `LIVE: https://…`. Record the LIVE and PR links.
- [ ] **Step 3:** Run `BASE_URL=<LIVE> npx playwright test e2e/live.spec.ts --project=desktop`. Expected: PASS.
- [ ] **Step 4:** Save the LIVE link and any frame gotcha to agentmemory. Leave uncommitted.

## Phase 2: Grow to all 240 methods (each task follows the Content Batch Procedure; ★ = republish after it)

| Task | Batch | Required real sandboxes in this batch |
|---|---|---|
| 25 | q01a | mean, median, standard-deviation, iqr, mad |
| 26 | q01b | skewness, kurtosis, z-score, modified-z-score, tukey-fences |
| 27 | q01c ★ | (by rule; isolation-forest, LOF and autoencoder are illustrative) |
| 28 | q03a, the rest (11 methods; `--only` excludes the 3 from Task 17) ★ | by rule (cramers-v and point-biserial expected real) |
| 29 | q04a | ols-regression, polynomial-regression (ridge expected real) |
| 30 | q04b | by rule |
| 31 | q04c ★ | by rule (logistic-regression expected real) |
| 32 | q05a ★ | kaplan-meier-estimator, log-rank-test |
| 33 | q07a | moving-average (holt-winters expected real) |
| 34 | q07b ★ | by rule |
| 35 | q08a | k-means |
| 36 | q08b | by rule (pca expected real) |
| 37 | q08c ★ | by rule |
| 38 | q09a ★ | by rule (funnel-decomposition and markov-chain expected real) |
| 39 | q10a, then q10b ★ | pagerank, dijkstra (q10a); fft (q10b) |
| 40 | q11a ★ | tf-idf |
| 41 | q12a ★ | multi-armed-bandits (Thompson runs), monte-carlo-simulation, queueing-erlang (Erlang C) |

### Task 42: Final check and final publish

- [ ] **Step 1:** Run `npm run typecheck && npm test && npm run check:content -- --full && npm run check:formulas && npm run check:python && npm run check:links && npm run build && npm run e2e`. Expected: every command passes. `check:content -- --full` reports 240/240 methods with details.
- [ ] **Step 2:** Publish (Task 24, step 2), then run `BASE_URL=<LIVE> npx playwright test e2e/live.spec.ts`. Expected: PASS.
- [ ] **Step 3:** Update graphify, and save the final state to agentmemory. Report the LIVE link, the PR link and any method whose examples are all `typical`.
