# Analysis Atlas: design

**Status:** the owner approved this design on 15 Dec 2026. Their final answers are included below.

**Reader:** the builder who plans and builds this demo. You know React, Next.js and basic statistics. You can't ask the owner questions, so this document gives every decision they made and marks every call that's left to you.

**Source brief:** [2026-12-15-analysis-atlas-brief.md](2026-12-15-analysis-atlas-brief.md) is the owner's original brief, copied word for word. It has the full method list and the field list for each method. This design changes and extends the brief wherever the two differ.

## 1. What is it, and why build it?

Analysis Atlas is a public web demo. A person with no statistics background starts from an everyday question, such as "Did my change actually cause sales to go up?". They click down a glowing left-to-right issue tree, or type their problem into a Cmd+K bar, and land on the right data analysis method. Each method page explains how to use the method, what its numbers mean and what to do next.

**Why:** it is a portfolio piece for the owner (Tony Pham) to show clients and employers. It shows how he guides a non-expert from a business question to the right analysis. Polish the guided paths and the "wow" moments first. A client should land on a fitting method within about 60 seconds of opening the link, and come away thinking the owner understands both the business and the math.

**Quality bar:** the brief names Stripe Docs, ObservableHQ, Brilliant.org and Linear. Calm and precise, interactive where it teaches, never a static Wikipedia tree or a Bootstrap form.

## 2. Goals, non-goals and anti-goals

### Goals

1. **Tree canvas.** 12 big questions branch through plain-English decision points into about 200 methods from the brief, plus 36 newer methods taken from research papers (section 6), about 237 in all.
2. **A full page for every method.** Every one gets all 8 parts from the brief, plus real-world business examples, the most-starred relevant GitHub repos and, where one exists, the key research paper (section 5).
3. **A sandbox for every method.** Each method gets 4–5 sliders that change sample data. The formula result and a plain-English verdict update live. Where the true math is too heavy for a browser, the outputs are simulated and clearly labelled "Illustrative" (section 7).
4. **Cmd+K bar.** It finds methods by name and reads messy scenarios like "I changed my checkout button and want to know if sales went up without an A/B test". It then lights up the path to the right method. It uses built-in phrase matching, with 20 example scenarios tuned to land right (section 8).
5. **Picture choices.** Where a choice is about the shape of the data, the user picks a small picture of what their data looks like, not a statistics term (section 4).
6. **Published** at the owner's demo site under the name `analysis-atlas` (section 10).

### Non-goals

- No accounts, saving, uploads of the user's own data, server, database or AI calls.
- English only. No Vietnamese version.
- No content editor: content lives in typed source files.

### Anti-goals (count as failure even if everything works)

- **Made-up facts.** No invented case study, paper, URL, star count or formula may be shown as real. Every real-world claim carries a source link. Anything simulated or typical says so on screen.
- **Jargon first.** No choice may need a statistics term to answer. Terms appear only after the user has picked, as a label they learn.
- **Simulated numbers without the "Illustrative" label**, anywhere.
- **A generic look:** a default React Flow theme, a Bootstrap feel, or a wall of text in the drawer.
- **A janky canvas** on a normal laptop, or a demo that can't be used on a phone.

## 3. Constraints

- **Static files only.** The demo site hosts static files on Cloudflare Pages and nothing else. Use Next.js with `output: 'export'`. No server features, no API routes, no runtime secrets, no keys in the code.
- **The link is public.** Ship no private data. `scripts/publish` refuses `.env*`, `.pem`, `.key` and similar files, any file over 25 MiB, and more than 20,000 files.
- **Where the code lives.** Put the source in `demos/analysis-atlas/` in this checkout, which is on branch `demo/bvbank-radar`. Do not commit it to that branch: its checks allow changes only inside `demos/bvbank-radar/`. Publishing pushes only the built output (section 10), so the source stays local.
- **"Edit with AI" frame.** Every published demo gets a script injected as the first script in `index.html`. It shows the demo inside a frame, with a panel in a strip below. Test the live link, not just a local preview, because an earlier fix (#17) was for blank pages caused by this setup.
- **Stack the owner named:** Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, React Flow (`@xyflow/react`) with `@dagrejs/dagre`, KaTeX and Lucide icons. The current versions on npm today are next 16.5, @xyflow/react 13.1, motion 15.0 (the new name of the Framer Motion package), katex 0.19 and tailwindcss 4.3.
- **Python checks need a virtual environment.** This machine's Python 3.15 has no numpy, scipy, statsmodels, scikit-learn or pandas. Install them in a local virtual environment inside `demos/analysis-atlas/`, which is never part of the build output.
- **Models, as the owner asked:** Build, Review, Verify and Finish run on Sonnet 5.5 at medium effort, and so do any helper agents in those stages.
- **Skills to use** (installed for this build): `frontend-design`, `react-flow`, `vercel-react-best-practices` and `web-design-guidelines`. Also already installed: `frontend-design-direction`, `motion-patterns`, `accessibility` and `dataviz`.
- **graphify:** once the source exists, build a graph of `demos/analysis-atlas/src` so later stages can search the code.
- **agentmemory:** save each settled decision or solved gotcha (project `tonypham-prototypes-deploy`).

## 4. What the user sees and does

### First screen

```
 ┌──────────────────────────────────────────────────────────────────────┐
 │ Analysis Atlas          [ Describe your problem…        ⌘K ]   ◐  ⓘ   │
 ├──────────────────────────────────────────────────────────────────────┤
 │                                                                      │
 │   What do you want      ○ What does my data look like?               │
 │   to find out?   ──────○ Is this difference real or just luck?       │
 │                  ──────○ What moves together?                        │
 │   Try:                  ○ What number or category happens next?      │
 │   [checkout button]     ○ How long until churn or failure?           │
 │   [which ad works]      ○ Did X actually cause Y?                    │
 │   [find my segments]    ○ … (12 in all)                     ▢ map    │
 └──────────────────────────────────────────────────────────────────────┘
```

- On the left of the canvas is a root node ("What do you want to find out?"). The 12 big questions sit to its right, each with an icon, a colour and an everyday subtitle (the brief's quoted questions).
- Under the hero there are 3 "Try" chips, picked from the 20 example scenarios. Picking one plays the path (see "Wow moments").
- Also on screen: a minimap, zoom controls, and a light/dark toggle that starts from the system setting.
- **Credit (the owner's choice):** a small footer line, "Built by Tony Pham", on the first screen and the same line in the about panel (ⓘ). No contact link.

### Walking the tree

- Clicking a question grows only its children, with a smooth layout animation. Branches the user didn't pick dim to about 25% but stay visible, which keeps the sense of lineage. The camera pans to keep the active path in view.
- Decision nodes ask one plain-English question, for example "Are the same people measured twice?". Each answer is a node or a card. Where the answer is about data shape, the card shows a picture (a probe) instead of a term.
- Probe pictures are small SVGs:
  - bell-shaped vs lopsided
  - with vs without extreme values
  - straight vs curved trend
  - 2 groups vs 3 or more
  - paired vs separate people
  - trend, seasonal and flat time series
  - counts with many zeros
  - clumped vs scattered points
  - before/after, with and without a comparison group
- A trail along the top reads the answers so far as a sentence, for example: "You want to prove cause → you have no A/B test → you have a before/after and a comparison group → **Difference-in-Differences**". Clicking any step goes back to it.
- Leaves are method nodes. Clicking one opens the method drawer. A method may sit at the end of more than one path (for example Kriging, under both "Predict values" and "Geography").
- Tree shape rules: no node has more than 7 children. Every method is reachable from the root by at least one path. Depth below a big question is 2–5 steps.
- Methods added from research papers carry a small "New research" badge on their node.

### Method drawer

The drawer opens on the right on desktop and as a full-height sheet on phones. The sections below are in reading order, with sticky section tabs at the top.

1. **What it is:** the name, a one-sentence summary and an everyday analogy.
2. **Try it** (the sandbox): sliders and the live result. Where the formula has a closed form, it also shows the formula with the numbers filled in. A verdict banner reads, for example, "ρ = 0.86 → strong upward trend: as X rises, Y keeps rising". The sandbox carries an "Illustrative" badge when simulated.
3. **Formula:** KaTeX. Hovering or tapping a symbol highlights its meaning in the legend, and the reverse also works.
4. **How to use it:** the data and columns you need, then 3–4 steps.
5. **What it gives you:** each output number with its valid range and meaning.
6. **Why pick it:** 3–4 benefits compared with the alternatives.
7. **Reading the result:** rules of thumb (good or significant vs not), how to answer the starting question, and what to do next.
8. **Watch out for:** assumptions and the ways it fails.
9. **Python:** a copy button, with the packages listed.
10. **In the real world:** 1–2 business examples (section 5).
11. **On GitHub:** 1–3 repos with a star count and the date it was checked (section 5).
12. **Research:** the key paper, if any.

### Wow moments (polish these first)

- **Path playback.** Picking an example scenario, or a Cmd+K result, animates the path one node at a time (about 300 ms per step). Each decision answer flashes on the trail. Then the drawer opens with the sandbox in focus.
- **A live sandbox** that responds within a frame as a slider moves.
- **Symbol-to-legend highlighting** in the formula.
- **Shareable links:** the URL updates as the user walks (for example `#/m/difference-in-differences`). Opening a link plays the path to that method, so the owner can send a client one link.

### Accessibility and phones

- Every visible node can be reached with Tab and the arrow keys. Enter picks. Esc closes the drawer. Focus stays inside the open drawer.
- `prefers-reduced-motion` turns the growth animations into instant changes.
- Colour is never the only signal. Text contrast meets WCAG AA. KaTeX outputs MathML for screen readers.
- At 390 px wide the canvas still pans and pinches, the drawer is a full-height sheet, and Cmd+K is a visible search button.

## 5. Content for each method

Every method record follows the brief's `TechniqueDetails` fields, with these additions:

| Field | Rule |
|---|---|
| `id`, `name`, `aliases[]` | Aliases feed search (for example "Spearman's rho", "rank correlation"). |
| `plainEnglishSummary`, `analogy` | One sentence each, with no jargon. |
| `formula` | `{ latex, symbols: Record<string,string>, substituted?(params) }`. Algorithms without one closed form (Isolation Forest, XGBoost) use their core scoring or objective formula. |
| `howToUse` | `{ inputs: string[], steps: string[] }`, with 3–4 steps. |
| `keyMetrics` | `{ name, range, meaning }[]` |
| `benefits` | 3–4 items. |
| `interpretingResults` | `{ rules: {when, means}[], answerTheQuestion, nextAction }` |
| `watchOutFor` | 2–4 items. |
| `pythonSnippet`, `pythonPackages[]` | Prefer scipy, statsmodels and scikit-learn. Use a specialist package when the method needs one (for example lifelines or linearmodels), and list it. |
| `realWorldExamples[]` | 1–2 items, see below. |
| `repos[]` | 1–3 items, see below. |
| `keyPaper?` | `{ title, authors, year, url }`. Required for methods added from research. Optional for the rest, when found during research. |
| `triggers[]`, `scenarios[]` | Plain-English phrases for Cmd+K (section 8). |
| `sandbox` | Section 7. |
| `source` | `"brief"` or `"research"`. |

### Real-world examples

- Each example has `{ kind: "case", org, question, whatTheyDid, outcome?, sourceTitle, sourceUrl, year }`. Good sources are company engineering blogs, published case studies, conference talks and papers.
- If no real, sourced case turns up after a fair search, use `{ kind: "typical", question, whatTheyDid }`. It shows on screen as "Typical use (illustrative)", with no organisation name.
- Never write an organisation's name without a source link that says they did it.

### GitHub repos ("most stars only")

A plain keyword search doesn't work. A test on 15 Dec 2026 showed it:

- "difference-in-differences" returned WinMerge, a file-diff tool.
- "kaplan meier" returned 12-star repos, which miss lifelines.
- "spearman correlation" returned nothing relevant.

The rule:

1. List the repos that truly implement the method, or show it solving a business problem. Check each one's README or docs.
2. Big general libraries count when they have the method (for example scikit-learn for `IsolationForest`). Point to the exact module.
3. From that list, keep the 1–3 with the most stars. Mark each as `implements` or `business-example`.
4. Read star counts from the GitHub API at build time and store them in a snapshot file with the date. Never fetch them live, and never type a count by hand.

### Writing the content

- Write the content in 12 batches, one per big question. Each batch covers the subtree (decision nodes and probes), the method records, the research extras (examples, repos and papers) and that batch's checks.
- The URL rule for content agents: every URL must come from a tool result in that session. The link check (section 9) enforces it.
- Methods named twice in the brief (Kriging) get one record and two paths.

## 6. New methods from research papers

The owner asked for methods that aren't in the brief, found through arXiv or other public research databases. Each one needs a real paper, a link and, if one exists, its most-starred implementation.

- **Candidate list:** a research scout searched arXiv and public databases. Its results are in the thread storage at `research/new-technique-candidates.json` and `research/new-technique-candidates.md`. The section below lists what it found.
- **What gets in:** all 36 candidates (the owner's choice, below), at 1–4 per big question. Each one is a full method record with `source: "research"`, a required `keyPaper` and the "New research" badge.

The scout's results, checked against the arXiv API, Crossref and GitHub on 15 Dec 2026, are copied beside this design as [2026-12-15-analysis-atlas-research-candidates.json](2026-12-15-analysis-atlas-research-candidates.json). It found 36 candidates: 29 rated high-confidence and 7 rated medium. "Medium" means the method is less established in industry, not that the facts are in doubt.

**The owner's choice: all 36,** including the 7 rated medium. They are sorted by big question below.

| Q | Method | Paper (first author, year of first arXiv version) | Most-starred repo (15 Dec 2026) |
|---|---|---|---|
| 1 | Dataset shift (data drift) detection | Stephan Rabanser et al., 2018 | evidentlyai/evidently (★ 8148) |
| 1 | ECOD (Empirical-CDF Outlier Detection) | Zheng Li et al., 2022 | yzhao062/pyod (★ 10125) |
| 1 | Matrix Profile (motifs and discords) | Chin-Chia Michael Yeh et al., 2016 | stumpy-dev/stumpy (★ 4190) |
| 2 | Always-valid p-values (mixture SPRT) | Ramesh Johari et al., 2015 | ovidijusku/msprt (★ 5) |
| 2 | Equivalence testing (TOST) | Daniël Lakens, 2017 | Lakens/TOSTER (★ 46) |
| 3 | Chatterjee's xi correlation | Sourav Chatterjee, 2019 | czbiohub-sf/xicor (★ 149) |
| 4 | AutoML stacking (AutoGluon-Tabular) | Nick Erickson et al., 2020 | autogluon/autogluon (★ 10864) |
| 4 | Conformal prediction intervals | Jing Lei et al., 2016 | scikit-learn-contrib/MAPIE (★ 1721) |
| 4 | TabPFN (tabular foundation model) | Noah Hollmann et al., 2025 | PriorLabs/TabPFN (★ 8629) |
| 5 | DeepSurv (neural Cox model) | Jared Katzman et al., 2016 | havakv/pycox (★ 1002) |
| 5 | Gradient-boosted survival (XGBoost AFT) | Avinash Barnwal et al., 2020 | dmlc/xgboost (★ 29082) |
| 6 | E-value sensitivity analysis | Tyler J. VanderWeele et al., 2017 | mayamathur/evalue_package (★ 16) |
| 6 | Staggered-rollout DiD (Callaway-Sant'Anna) | Brantly Callaway et al., 2018 | bcallaway11/did (★ 431) |
| 6 | Synthetic Difference-in-Differences (SDID) | Dmitry Arkhangelsky et al., 2018 | synth-inference/synthdid (★ 320) |
| 7 | Chronos (language-model style forecasting) | Abdul Fatir Ansari et al., 2024 | amazon-science/chronos-forecasting (★ 6554) |
| 7 | DeepAR (global probabilistic forecasting) | David Salinas et al., 2017 | awslabs/gluonts (★ 5273) |
| 7 | Hierarchical forecast reconciliation (MinT) | Shanika L. Wickramasuriya et al., 2019 | Nixtla/hierarchicalforecast (★ 775) |
| 7 | TimesFM (time-series foundation model) | Abhimanyu Das et al., 2023 | google-research/timesfm (★ 36397) |
| 8 | PaCMAP (structure-preserving 2-D map) | Yingfan Wang et al., 2020 | YingfanWang/PaCMAP (★ 1037) |
| 9 | Accumulated Local Effects (ALE) plots | Daniel W. Apley et al., 2016 | SeldonIO/alibi (★ 2652) |
| 9 | Counterfactual explanations (DiCE) | Ramaravind Kommiya Mothilal et al., 2019 | interpretml/DiCE (★ 1535) |
| 10 | Multiscale Geographically Weighted Regression (MGWR) | A. Stewart Fotheringham et al., 2017 | pysal/mgwr (★ 441) |
| 10 | ROCKET (random-kernel time-series classification) | Angus Dempster et al., 2019 | sktime/sktime (★ 10129) |
| 10 | node2vec (network embeddings) | Aditya Grover et al., 2016 | aditya-grover/node2vec (★ 2741) |
| 11 | SetFit (few-shot text classification) | Lewis Tunstall et al., 2022 | huggingface/setfit (★ 2884) |
| 11 | Zero-shot text classification (NLI) | Wenpeng Yin et al., 2019 | huggingface/transformers (★ 169857) |
| 12 | Bayesian optimisation (BoTorch) | Maximilian Balandat et al., 2019 | meta-pytorch/botorch (★ 3675) |
| 12 | Off-policy evaluation | Yuta Saito et al., 2020 | st-tech/zr-obp (★ 724) |
| 12 | Policy learning from observational data | Susan Athey et al., 2017 | grf-labs/policytree (★ 90) |
| 2 | Delta method for ratio metrics (medium) | Alex Deng et al., 2018 | none found |
| 3 | Phi-K correlation (medium) | M. Baak et al., 2018 | KaveIO/PhiK (★ 176) |
| 3 | Item2Vec (item embeddings from baskets) (medium) | Oren Barkan et al., 2016 | yudi-mars/daisyRec (★ 550) |
| 5 | Conformalized survival analysis (medium) | Emmanuel J. Candès et al., 2021 | zhimeir/cfsurvival (★ 4) |
| 8 | Deep Embedded Clustering (DEC) (medium) | Junyuan Xie et al., 2015 | XifengGuo/DEC-keras (★ 501) |
| 9 | Predictive process monitoring (LSTM next-step) (medium) | Niek Tax et al., 2016 | verenich/ProcessSequencePrediction (★ 104) |
| 11 | LLM-assisted text annotation (medium) | Fabrizio Gilardi et al., 2023 | none found |

**Two methods have no repo:** the delta method and LLM-assisted text annotation. The scout found no implementation it could check. Their "On GitHub" section says "No widely used implementation found" unless the build-time research finds one that passes the section 5 rule.

**Notes for the builder:**
- **The paper year** is that of the first arXiv version. The journal year can differ.
- **Some star counts belong to a general library**, not the method itself: zero-shot classification → transformers, ROCKET → sktime, ALE → alibi, XGBoost AFT → xgboost. Point to the exact module.
- **Some repos are very small** (always-valid p-values ★5, E-value ★16, TOSTER ★46). These are the most-starred real implementations found. Show them anyway, because "most stars" is relative to the method.
- **Section 5 applies to these methods too.** Each one still needs real-world examples, and its repos must be re-checked at build time.

## 7. Sandboxes

The owner's choice: every method gets sliders. Where the true math is too heavy for a browser, the outputs are simulated and labelled.

- **Shared sandbox kinds.** Each method plugs its own calculation and verdict into one of about 14 shared kinds. Group them as you see fit from this list: one column's distribution, outliers, two groups, 3+ groups, a 2×2 or larger table, two variables moving together, regression, counts, classification, time to event, before/after (causal), time series, clusters and dimensions, journeys and funnels, networks, maps, signals, text, decisions and simulation.
- **Sample data** comes from a seeded generator, so the same slider positions always give the same data. Sliders are things a non-expert understands: "how different the groups are", "how noisy", "how many people", "add an extreme value".
- **Real math (`mode: "real"`):** a method is real if an exact calculation can be written in about 60 lines of TypeScript, with no machine-learning library, and tested against scipy, statsmodels or scikit-learn. Everything else is illustrative. Examples of real ones: Ridge, logistic regression, PCA, DBSCAN, Holt-Winters. Examples of illustrative ones: ARIMA, Cox, XGBoost. This is my reading of the owner's "simulate where the real math is too heavy": too heavy to compute, or too heavy to build correctly. At least these methods must be real:
  - Pearson, Spearman, Kendall
  - one-sample, two-sample, paired and Welch t-tests
  - Mann-Whitney U, Wilcoxon, Kruskal-Wallis, one-way ANOVA
  - chi-square, Fisher's exact, McNemar
  - z-score, modified z-score, Tukey fences
  - mean, median, SD, IQR, MAD, skewness, kurtosis
  - OLS and polynomial regression
  - Kaplan-Meier, log-rank
  - Difference-in-Differences
  - Bonferroni, Benjamini-Hochberg
  - Bayesian A/B (beta-binomial), Thompson Sampling (simulated runs), Monte Carlo, Erlang C
  - moving average, k-means, PageRank, Dijkstra, TF-IDF, FFT
- **Simulated (`mode: "illustrative"`).** The outputs are believable and fixed for each seed, and the "Illustrative: simulated numbers, not computed by this method" badge is always visible. Examples: XGBoost, TabNet, BERTopic, graph neural networks and Prophet.
- **Verdict banner:** the plain-English reading is worked out from the rules in `interpretingResults`, so the banner and the "Reading the result" section never disagree.

## 8. Cmd+K bar

- **Two modes in one box:** the name search (fuzzy, over names and aliases) and the scenario match (over `triggers`, `scenarios` and decision-node phrases).
- **Scenario matching** happens in the browser. Text is split into words and lightly stemmed, and a synonym table maps everyday words to concepts: "went up, increase, lift" → effect; "without an A/B test, no experiment" → observational causal; "how long until, churn" → time to event. Scores combine concept overlap with phrase bonuses.
- **Results:** the top 5, each showing its path as a breadcrumb. Picking one plays the path.
- **The 20 example scenarios** are a test fixture with an expected method. Write them to cover all 12 big questions, starting with the brief's checkout-button example.
- **The checkout-button example.** The brief sends it to "Difference-in-Differences or Interrupted Time Series". That sentence never says whether there is a comparison group, and that fact decides between the two methods. So the playback stops at the decision node "Is there a group that didn't get the change?" and lights up both methods. The verdict reads: "If yes: Difference-in-Differences. If you only have before/after for everyone: Interrupted Time Series." The user picks, which shows real expertise. Interrupted Time Series is named in the brief, so it becomes a method too.
- **A held-out check:** 40 rewordings of the scenarios, written by a different agent that can't see the triggers. At least 90% must have the expected method in the top 3.

## 9. Checks (how we know it's done)

| # | Check | Pass rule |
|---|---|---|
| 1 | `npm run build` (static export) and `tsc --noEmit` | `out/index.html` exists, no type errors |
| 2 | Content check | Every brief method maps to a record (a checklist from the brief). Every field meets section 5's rules. Every method is reachable from the root. No node has more than 7 children. |
| 3 | Formula check | Every LaTeX string renders with KaTeX `throwOnError: true`, and so do the filled-in versions at the default slider values. |
| 4 | Python check | Every snippet parses. Snippets that import only numpy, pandas, scipy, statsmodels or scikit-learn run on sample data within 20 s. The rest must import real packages that are listed in `pythonPackages`. |
| 5 | Sandbox check | Every method has a sandbox. Real ones match reference values from a Python script (scipy or statsmodels) within tolerance. Simulated ones carry the label. |
| 6 | Search check | All 20 example scenarios rank their method first (for the checkout example: Difference-in-Differences and Interrupted Time Series as the top 2, and the playback stops at the comparison-group node). At least 90% of the 40 rewordings have it in the top 3. |
| 7 | Link check | Every external URL (examples, repos, papers) answers 2xx or 3xx. Star counts come only from the snapshot file. |
| 8 | Browser check (Playwright, 1440 px and 390 px wide) | Walk a path to Spearman, open the drawer, move a slider and see the value and banner change. Run the checkout scenario in Cmd+K and see the path light up to the comparison-group node, with both methods offered. No console errors. A reduced-motion run passes. |
| 9 | Publish | `scripts/publish analysis-atlas <absolute path to out>` from a fresh clone prints `LIVE:`, and the live link works inside the "Edit with AI" frame. |

## 10. Order of work and publishing

**The owner's choice: publish early, then grow.** About 237 full records, each with its own research, is the largest risk to the schedule, so the work comes in this order:

1. **First slice:** the whole tree, including every decision node and every method node; all the wow features; and 2 big questions fully done. I suggest "Did X actually cause Y?" and "Is this difference real or just luck?", the most client-relevant. Every other method shows a short card that says "Full guide coming". Publish this slice.
2. **Then add the other 10 big questions in batches.** Republish after each batch passes checks 2–7. The same link updates each time.

### Publishing

The owner approved publishing at the end. That approval covers pushing a `demo/analysis-atlas` branch and opening or updating its draft PR, and nothing else.

1. Clone `tonydata22au/tonypham-prototypes-deploy` into a temporary folder.
2. Run `scripts/publish analysis-atlas <absolute path to demos/analysis-atlas/out>`.
3. Report the `LIVE:` link and the PR link.

Never merge the PR, push to `main` or set secrets.

## 11. Approaches considered

| Decision | Options | Picked (by the owner) | Why |
|---|---|---|---|
| Main screen | Left-to-right tree canvas; radial "constellation"; guided columns | **Tree canvas** | Matches the brief's "data lineage" idea and reads well with 200+ leaves. The radial layout gets hard to read at this size, and the columns lose the canvas "wow". |
| Cmd+K | Built-in phrase matching; a small AI model in the browser (~25 MB); Claude through a server function | **Phrase matching** | Instant, free and works offline. The browser model is heavy on phones. The server version needs a key and costs money on a public link. |
| How deep | All ~200 in full, with checks; ~80 core; ~40 key | **All, with checks** | The brief asks for every method in full. The checks keep 100,000 words honest. |
| Sandbox | ~15 real; ~40 real; every method (simulated where heavy) | **Every method** | The owner wants sliders everywhere. The labels keep it honest. |
| Audience | Portfolio; a team tool; learners; a public post | **Portfolio** | Polish the guided paths and wow moments first. |
| New methods from research | The 29 high-confidence ones; all 36; the strongest one per question | **All 36** | The owner wants the wider set. The "medium" rating means less used in industry, not that the facts are in doubt. |
| Order of work | Publish a first version early and add batches; publish once at the end | **Publish early** | It exposes the live "Edit with AI" frame early and lowers the schedule risk. |
| Credit | A footer line; a footer line plus a contact link; none | **A footer line** | "Built by Tony Pham", in the footer and the about panel. |

## 12. Left to the builder

- File layout, state management, and how the content is split into chunks. Load each big question's content only when it's first needed. Keep the search index small and load it up front.
- The visual identity within the quality bar: type, colour per question, and node and edge styling. Use the `frontend-design` and `frontend-design-direction` skills.
- The fuzzy-search approach: a small hand-written scorer or a library already common in the ecosystem.
- Whether to show filled-in formulas for each closed-form method.
- How links encode the path (a hash route is enough).
- How to split the content batches between agents, as long as each batch passes checks 2–7 before the next starts.

## 13. Calls I made (please check)

- The rule for which sandboxes run real math (section 7). It gives about 45 required methods plus any that are small to build exactly.
- The checkout-button example stops at the comparison-group question and offers both Difference-in-Differences and Interrupted Time Series. Interrupted Time Series becomes a method (section 8).
- Research methods that are variants of a brief method (for example Synthetic Difference-in-Differences, or Multiscale Geographically Weighted Regression) get their own records.

- Not committing anything to `demo/bvbank-radar`. The source lives uncommitted in `demos/analysis-atlas/`, and only the built output is published.
- English only. A light/dark toggle that follows the system setting.
- Shareable hash links that play the path.
- "Typical use (illustrative)" examples where no real, sourced case exists.
- A key paper is required only for methods added from research, and optional for the rest.
- A held-out rewording test for Cmd+K, so the 20 example scenarios aren't the only proof.
- The package `motion` (the current name of Framer Motion) and `katex` directly (the `react-katex` wrapper is unmaintained).
