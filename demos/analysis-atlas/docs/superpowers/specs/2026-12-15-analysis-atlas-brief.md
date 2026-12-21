# Project: Interactive Data Analysis Technique Selector & Issue-Tree Explorer

## 1. Context & Goal
I want to build a standout, interactive demo web application that helps everyday users—who have zero background in statistics, econometrics, or machine learning—discover the exact data analysis technique they need. 

Instead of forcing users to browse alphabetical lists or know technical jargon (like "heteroscedasticity" or "non-parametric"), the app starts with **plain-English business/everyday questions** and visually breaks them down like an interactive **data lineage / issue tree** until arriving at a single downstream technique.

Once a user reaches a downstream technique, the website **must clearly explain**:
1. **The Mathematical Formula** (rendered cleanly with interactive symbol definitions)
2. **Step-by-Step How to Use It** (required data format, inputs, and practical execution steps)
3. **Key Metrics & Outputs** (what numbers/scores it produces, e.g., *p*-value, $\rho$, $R^2$, hazard ratio, silhouette score)
4. **Key Benefits & When It Shines** (why choose this over alternatives)
5. **How to Interpret & Use the Results to Answer the Original Question** (plain-English translation of what "good/significant" vs. "bad/insignificant" numbers mean and what business/research action to take next)

## 2. Creative Direction ("Think Out of the Box")
Treat the architectural ideas below as a **baseline reference, not a rigid box**. I want you to push the UX and visual design further—think like a combination of **Stripe Docs, ObservableHQ, Brilliant.org, and Linear**:
- **Do not** build a boring, static Wikipedia-style tree or a generic Bootstrap form.
- **Inventive UX Ideas to Explore & Elevate:**
  - **Progressive Lineage Canvas:** An infinite or smooth-panning left-to-right issue tree (e.g., using React Flow + Dagre or custom SVG/Canvas) where clicking a "Big Question" organically grows/illuminates the downstream branches while dimming unselected paths, showing real-time "data lineage" of their logic.
  - **Visual Micro-Probes Instead of Jargon:** When narrowing down data shape (e.g., *Normal vs. Skewed*, *Linear vs. Curved*, *2 Groups vs. 3+ Groups*), embed tiny, interactive SVG sparklines or clickable visual cards so users pick what their data *looks like* rather than reading statistical definitions.
  - **Live "Formula & Interpretation Sandbox" on Leaf Nodes:** When a user lands on a technique (e.g., Spearman's Rank Correlation or Mann-Whitney U), let them tweak 4–5 interactive sample numbers/sliders right inside the drawer to watch the LaTeX formula recalculate live **and dynamically update the plain-English interpretation banner** (e.g., *"Result: ρ = 0.86 → Strong positive upward trend; as X rises, Y consistently rises"*).
  - **"Reverse-Engineer My Problem" Omni-Bar:** A top command bar (`Cmd+K`) where a user can type a messy plain-English scenario (e.g., *"I changed my app's checkout button and want to know if sales actually went up without an A/B test"*) and watch the issue tree automatically highlight and trace the path down to *Difference-in-Differences* or *Interrupted Time Series*.

## 3. Comprehensive Knowledge Base (All 16 Analytical Domains to Include)
Design a clean, modular, strongly-typed knowledge graph (`src/data/taxonomy.ts`) that supports the complete universe of data analysis techniques across these **12 Core Questions / 16 Domains**:

1. **Explore & Spot Anomalies ("What does my data look like, and what is broken?")**
   - *Distribution & Summary:* Mean, Median, Mode, SD, IQR, MAD, KDE, Q-Q Plots, Shapiro-Wilk, Anderson-Darling, Kolmogorov-Smirnov, Skewness, Kurtosis, Pareto/ABC, Cohort, RFM.
   - *Outliers:* Z-score, Modified Z-score, Tukey's IQR fences, Grubbs' test, Mahalanobis distance, Local Outlier Factor (LOF), Isolation Forest, One-Class SVM, Autoencoder reconstruction error.
2. **Compare Groups & Test Hypotheses ("Is this difference real or just luck?")**
   - *Parametric:* One/Two-sample/Paired *t*-tests, Welch's *t*-test, ANOVA, ANCOVA, MANOVA, F-test, Levene's test.
   - *Non-Parametric:* Mann-Whitney *U*, Wilcoxon signed-rank, Kruskal-Wallis, Friedman test, Mood's median, Sign test.
   - *Categorical:* Chi-Square ($\chi^2$), Fisher's exact test, McNemar's test, Cochran's Q, G-test, Mantel-Haenszel.
   - *Multiple Testing & Meta-Analysis:* Tukey's HSD, Bonferroni, Benjamini-Hochberg (FDR), SPRT, Group Sequential, CUPED, Bayesian A/B, Fisher's combined *p*-value method, Stouffer's Z, Random-Effects Meta-Analysis.
3. **Measure Relationships ("What moves together?")**
   - *Correlation:* Pearson's *r*, Spearman's rank ($\rho$), Kendall's tau ($\tau$), Point-biserial, Cramér's V, Distance correlation, Mutual Information, MIC.
   - *Co-occurrence:* Apriori, FP-Growth, Association rules (Support/Confidence/Lift).
4. **Predict Values & Categories ("What number or category happens next?")**
   - *Continuous:* OLS Linear, Polynomial, Ridge, Lasso, ElasticNet, Quantile, Robust (Huber/RANSAC), SVR, Kriging, GAMs, LOESS, MARS, Decision Trees, Random Forest, XGBoost, LightGBM, CatBoost, TabNet.
   - *Counts:* Poisson, Negative Binomial, Zero-Inflated (ZIP/ZINB).
   - *Classification:* Logistic Regression, Probit, LDA, QDA, Naive Bayes, KNN, SVM, Calibration (Platt, Isotonic).
5. **Predict Waiting Times ("How long until churn, failure, or conversion?")**
   - Kaplan-Meier, Nelson-Aalen, Log-rank test, Cox Proportional Hazards, Time-varying Cox, Weibull/Exponential AFT, Fine-Gray Competing Risks.
6. **Prove Cause & Effect ("Did X actually cause Y without an A/B test?")**
   - Difference-in-Differences (DiD), Event Study, Synthetic Control (SCM), Bayesian Structural Time Series (BSTS), Regression Discontinuity (RDD), Instrumental Variables (IV / 2SLS), Propensity Score Matching (PSM), IPTW, Doubly Robust (AIPW), Double ML (DML), Causal Forests, Uplift Meta-learners (S/T/X/R), DAGs, Structural Equation Modeling (SEM), PC/LiNGAM causal discovery.
7. **Forecast & Track Over Time ("How is this evolving, and where is it headed?")**
   - Moving Averages, Holt-Winters, STL Decomposition, Kalman Filter, ARIMA, SARIMA, ARIMAX, VAR, VECM, Prophet, TBATS, GARCH/ARCH, ADF/KPSS stationarity, Johansen cointegration, Granger causality, PELT/CUSUM changepoint detection, Fixed/Random Effects panel models, Linear Mixed-Effects.
8. **Uncover Hidden Groups & Traits ("What natural segments exist without labels?")**
   - *Clustering:* K-Means, K-Medoids, K-Prototypes, Fuzzy C-Means, GMM, Hierarchical, BIRCH, DBSCAN, HDBSCAN, OPTICS, Spectral clustering.
   - *Dimensionality & Psychometrics:* PCA, Kernel PCA, SVD, ICA, NMF, t-SNE, UMAP, MDS, EFA/CFA, CCA, PLS, Correspondence Analysis, Item Response Theory (IRT), Latent Class Analysis (LCA).
9. **Map Journeys & Credit ("In what order do events happen, and what drove the result?")**
   - Multiplicative funnel decomposition, PrefixSpan, Markov chain transitions, Process Mining (Alpha/Inductive/Heuristic miners, conformance checking), Marketing Mix Modeling (MMM), Shapley Value Attribution, SHAP, LIME.
10. **Networks, Geography & Signals ("How do connections, maps, or waves shape outcomes?")**
    - *Graphs:* Degree/Betweenness/Eigenvector centrality, PageRank, Louvain/Leiden communities, Link prediction, Dijkstra, Max-Flow/Min-Cut, GNNs.
    - *Spatial:* Moran's *I*, Getis-Ord Gi* hotspots, Geographically Weighted Regression (GWR), Kriging.
    - *Signals:* Fast Fourier Transform (FFT), Wavelets, Dynamic Time Warping (DTW).
11. **Text & Qualitative Meaning ("What are people saying or meaning?")**
    - TF-IDF, LDA, BERTopic, NER, Aspect-Based Sentiment, Embeddings/RAG clustering, Thematic analysis, Grounded theory, Qualitative Comparative Analysis (QCA), Delphi method.
12. **Optimize & Decide Under Uncertainty ("What is the best action to take?")**
    - Linear Programming (LP), Mixed-Integer Programming (MILP), Convex optimization, Multi-Armed Bandits (Thompson Sampling, UCB), Contextual Bandits, Reinforcement Learning, Monte Carlo simulation, Discrete-Event Simulation, Agent-Based Modeling, Queueing theory (Erlang), EVPI.

## 4. Technical & Leaf-Node Data Requirements
1. **Tech Stack:** Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, `@xyflow/react` + `@dagrejs/dagre` (or an even better custom interactive tree engine if you propose one), `katex` / `react-katex` for crisp math rendering, and Lucide icons.
2. **Required Leaf Node Schema (`TechniqueDetails`):**
   Every technique node must structure its explanation around helping a beginner go from raw data to a clear decision:
   - `name` & `plainEnglishSummary`: 1-sentence jargon-free explanation + real-world analogy.
   - `formula`: Exact LaTeX equation + interactive symbol/variable legend (`Record<string, string>`).
   - `howToUse`: Required data inputs/columns + 3–4 concise step-by-step execution instructions.
   - `keyMetrics`: List of output metrics produced (e.g., *p*-value, correlation coefficient, confidence interval, error score) and their valid ranges.
   - `benefits`: 3–4 bullet points explaining why this technique is advantageous (e.g., *"Immune to extreme outliers," "Works with small sample sizes"*).
   - `interpretingResults`: Clear guide on how to read the numbers (thresholds/rules of thumb) and **how to directly answer the user's starting question and decide what to do next**.
   - `watchOutFor`: Key assumptions or pitfalls when this method fails.
   - `pythonSnippet`: Clean, copy-pasteable Python code (`scipy`/`statsmodels`/`scikit-learn`).
3. **Completeness Strategy:**
   - Architect the data schema so **all 16 domains / ~150+ techniques** are represented cleanly in the tree and searchable via the `Cmd+K` omni-bar.
