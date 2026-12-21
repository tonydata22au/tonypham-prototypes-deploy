"""Writes tests/fixtures/stats-reference.json from scipy/statsmodels.
Run with: npm run ref:stats  (.venv/bin/python -I)."""
import json
import runpy
from pathlib import Path
import numpy as np
import statsmodels.api as sm
from scipy import stats, special

FIX = Path(__file__).resolve().parents[2] / "tests" / "fixtures"
inputs = json.loads((FIX / "stats-inputs.json").read_text())

# Later batches register cases here: id -> function(inputs) -> dict of results.
def correlation(inp):
    res = {}
    for name, d in inp["correlation"].items():
        x, y = d["x"], d["y"]
        pr, sp, kt = stats.pearsonr(x, y), stats.spearmanr(x, y), stats.kendalltau(x, y, method="asymptotic")
        res[name] = {
            "pearson": {"r": float(pr.statistic), "p": float(pr.pvalue)},
            "spearman": {"rho": float(sp.statistic), "p": float(sp.pvalue)},
            "kendall": {"tau": float(kt.statistic), "p": float(kt.pvalue)},
        }
    return res


def did(inp):
    d = inp["did"]
    t, po = np.array(d["treat"], float), np.array(d["post"], float)
    X = sm.add_constant(np.column_stack([t, po, t * po]))  # y ~ treat + post + treat:post, non-robust SE
    r = sm.OLS(np.array(d["y"], float), X).fit()
    return {"effect": float(r.params[3]), "se": float(r.bse[3]), "p": float(r.pvalues[3])}


def its(inp):
    d = inp["its"]
    y, k = np.array(d["y"], float), d["breakAt"]
    t = np.arange(len(y), dtype=float)
    post = (t >= k).astype(float)
    since = np.where(t >= k, t - k, 0.0)  # y ~ t + post + t_since
    r = sm.OLS(y, sm.add_constant(np.column_stack([t, post, since]))).fit()
    return {"level": float(r.params[2]), "levelP": float(r.pvalues[2]), "slope": float(r.params[3]), "slopeP": float(r.pvalues[3])}


def rdd(inp):
    d = inp["rdd"]
    x, y = np.array(d["x"], float) - d["cutoff"], np.array(d["y"], float)
    k = np.abs(x) <= d["bandwidth"]  # local linear, uniform kernel: y ~ x + above + above:x
    above = (x >= 0).astype(float)
    r = sm.OLS(y[k], sm.add_constant(np.column_stack([x[k], above[k], above[k] * x[k]]))).fit()
    return {"jump": float(r.params[2]), "se": float(r.bse[2]), "p": float(r.pvalues[2]), "n": int(k.sum())}


def iv(inp):
    from statsmodels.sandbox.regression.gmm import IV2SLS  # 2SLS with one instrument
    d = inp["iv"]
    r = IV2SLS(np.array(d["y"], float), sm.add_constant(np.array(d["x"], float)), sm.add_constant(np.array(d["z"], float))).fit()
    return {"effect": float(r.params[1]), "se": float(r.bse[1])}


def evalue(inp):
    # VanderWeele & Ding 2017 closed form: E = RR + sqrt(RR (RR - 1)) with RR flipped to >= 1; the CI limit nearer 1 is used (1 if the CI covers 1)
    f = lambda r: (lambda q: q + np.sqrt(q * (q - 1)))(max(r, 1 / r))
    out = []
    for c in inp["evalue"]:
        lim = c["lo"] if c["rr"] >= 1 else c["hi"]
        covers = c["lo"] <= 1 <= c["hi"]
        out.append({"e": float(f(c["rr"])), "eCi": 1.0 if covers else float(f(lim))})
    return out


def parametric(inp):
    from statsmodels.stats.weightstats import ttost_ind
    d = inp["parametric"]
    a, b, pa, pb, g = d["a"], d["b"], d["pairedA"], d["pairedB"], d["groups"]
    t = lambda r: {"t": float(r.statistic), "p": float(r.pvalue), "df": float(r.df)}
    fa = np.var(a, ddof=1) / np.var(b, ddof=1)
    dfa, dfb = len(a) - 1, len(b) - 1
    lv = stats.levene(*g, center="median")
    an = stats.f_oneway(*g)
    return {
        "oneSample": t(stats.ttest_1samp(a, d["mu"])),
        "twoSample": t(stats.ttest_ind(a, b, equal_var=True)),
        "welch": t(stats.ttest_ind(a, b, equal_var=False)),
        "paired": t(stats.ttest_rel(pa, pb)),
        "anova": {"f": float(an.statistic), "p": float(an.pvalue)},
        "fTest": {"f": float(fa), "p": float(2 * min(stats.f.cdf(fa, dfa, dfb), stats.f.sf(fa, dfa, dfb)))},
        "levene": {"w": float(lv.statistic), "p": float(lv.pvalue)},
        "tost": {"p": float(ttost_ind(np.array(a), np.array(b), d["tost"]["low"], d["tost"]["upp"], usevar="pooled")[0])},
    }


def ancova(inp):
    d = inp["ancova"]
    X = sm.add_constant(np.column_stack([d["group"], d["cov"]]))  # y ~ group + covariate
    r = sm.OLS(np.array(d["y"], float), X).fit()
    return {"adjDiff": float(r.params[1]), "se": float(r.bse[1]), "p": float(r.pvalues[1]), "slope": float(r.params[2])}


def manova(inp):
    import pandas as pd
    from statsmodels.multivariate.manova import MANOVA
    d = inp["manova"]
    row = MANOVA.from_formula("y1 + y2 ~ C(group)", data=pd.DataFrame(d)).mv_test().results["C(group)"]["stat"].loc["Wilks' lambda"]
    return {"lambda": float(row["Value"]), "f": float(row["F Value"]), "df1": float(row["Num DF"]), "df2": float(row["Den DF"]), "p": float(row["Pr > F"])}


def nonparametric(inp):
    from statsmodels.stats.contingency_tables import StratifiedTable, cochrans_q, mcnemar
    d = inp["nonparametric"]
    a, b, df, g = d["a"], d["b"], d["diffs"], d["groups"]
    mw = stats.mannwhitneyu(a, b, alternative="two-sided", method="asymptotic", use_continuity=True)
    wx = stats.wilcoxon(df, zero_method="wilcox", correction=False, method="approx")
    kw, fr = stats.kruskal(*g), stats.friedmanchisquare(*d["friedman"])
    md = stats.median_test(*g)
    md2 = stats.median_test(a, b)
    sg = stats.binomtest(d["signK"], d["signN"], 0.5)
    c2 = lambda t, **k: (lambda r: {"stat": float(r.statistic), "p": float(r.pvalue), "df": float(r.dof)})(stats.chi2_contingency(t, correction=False, **k))
    fe = stats.fisher_exact(d["table2"])
    fs = stats.fisher_exact(d["small"])
    mc = mcnemar(d["mcnemar"], exact=False, correction=True)
    cq = cochrans_q(np.array(d["cochran"]))
    st = StratifiedTable([np.array(t) for t in d["strata"]])
    mh = st.test_null_odds(correction=True)
    return {
        "mannWhitney": {"u": float(mw.statistic), "p": float(mw.pvalue)},
        "wilcoxon": {"t": float(wx.statistic), "p": float(wx.pvalue)},
        "kruskal": {"h": float(kw.statistic), "p": float(kw.pvalue)},
        "friedman": {"chi": float(fr.statistic), "p": float(fr.pvalue)},
        "mood": {"chi": float(md[0]), "p": float(md[1])},
        "mood2": {"chi": float(md2[0]), "p": float(md2[1])},
        "sign": {"p": float(sg.pvalue)},
        "chiSquare": c2(d["table"]),
        "gTest": c2(d["table"], lambda_="log-likelihood"),
        "fisher": {"or": float(fe[0]), "p": float(fe[1])},
        "fisherSmall": {"or": float(fs[0]), "p": float(fs[1])},
        "mcnemar": {"stat": float(mc.statistic), "p": float(mc.pvalue)},
        "cochran": {"q": float(cq.statistic), "p": float(cq.pvalue)},
        "mantelHaenszel": {"stat": float(mh.statistic), "p": float(mh.pvalue), "or": float(st.oddsratio_pooled)},
    }


def multiple(inp):
    from scipy.integrate import quad
    from statsmodels.stats.meta_analysis import combine_effects
    from statsmodels.stats.multitest import multipletests
    d = inp["multiple"]
    p = np.array(d["pvals"], float)
    bon, bh = multipletests(p, alpha=0.05, method="bonferroni"), multipletests(p, alpha=0.05, method="fdr_bh")
    fi, st = stats.combine_pvalues(p, method="fisher"), stats.combine_pvalues(p, method="stouffer")
    sw = stats.combine_pvalues(p, method="stouffer", weights=np.array(d["weights"], float))

    def bayes(b):  # P(B > A) with Beta(1 + successes, 1 + failures) posteriors, by numerical integration
        a, c = stats.beta(1 + b["sA"], 1 + b["nA"] - b["sA"]), stats.beta(1 + b["sB"], 1 + b["nB"] - b["sB"])
        return {"probB": float(quad(lambda x: a.pdf(x) * c.sf(x), 0, 1, epsabs=1e-12, epsrel=1e-12, limit=200)[0])}

    s = d["sprt"]
    xs = np.array(s["xs"])
    k, n = np.cumsum(xs), np.arange(1, len(xs) + 1)
    llr = stats.binom.logpmf(k, n, s["p1"]) - stats.binom.logpmf(k, n, s["p0"])  # the binomial coefficient cancels
    up, lo = np.log((1 - s["beta"]) / s["alpha"]), np.log(s["beta"] / (1 - s["alpha"]))
    hit = np.nonzero((llr >= up) | (llr <= lo))[0]

    c = d["cuped"]
    x, y = np.concatenate([c["xC"], c["xT"]]), np.concatenate([c["yC"], c["yT"]])
    theta = sm.OLS(y, sm.add_constant(x)).fit().params[1]  # cov(x, y) / var(x)
    adj = lambda yy, xx: np.array(yy) - theta * (np.array(xx) - x.mean())
    naive, cup = stats.ttest_ind(c["yT"], c["yC"], equal_var=False), stats.ttest_ind(adj(c["yT"], c["xT"]), adj(c["yC"], c["xC"]), equal_var=False)

    m = d["meta"]
    r = combine_effects(np.array(m["effects"]), np.array(m["variances"]), method_re="dl")
    z = r.mean_effect_re / r.sd_eff_w_re

    mx = d["mixture"]
    xs2, sig, tau = np.array(mx["xs"]), mx["sigma2"], mx["tau2"]
    nn, xbar = len(xs2), xs2.mean()
    lam = quad(lambda t: np.exp(nn * t * xbar / sig - nn * t * t / (2 * sig)) * stats.norm.pdf(t, 0, np.sqrt(tau)), -np.inf, np.inf, epsabs=1e-13, epsrel=1e-12)[0]

    dl = d["delta"]
    num, den = np.array(dl["x"], float), np.array(dl["y"], float)
    cov = np.cov(num, den)  # delta method: variance of mean(x) / mean(y) is g' Cov g / n with gradient g
    g = np.array([1 / den.mean(), -num.mean() / den.mean() ** 2])
    return {
        "bonferroni": {"adj": bon[1].tolist(), "rejected": int(bon[0].sum())},
        "bh": {"adj": bh[1].tolist(), "rejected": int(bh[0].sum())},
        "fisher": {"stat": float(fi.statistic), "p": float(fi.pvalue)},
        "stouffer": {"z": float(st.statistic), "p": float(st.pvalue)},
        "stoufferW": {"z": float(sw.statistic), "p": float(sw.pvalue)},
        "bayes": bayes(d["bayes"]),
        "bayesSmall": bayes(d["bayesSmall"]),
        "sprt": {"llr": float(llr[-1]), "upper": float(up), "lower": float(lo), "stopAt": int(hit[0]) + 1 if len(hit) else 0, "path": llr.tolist()},
        "cuped": {"theta": float(theta), "diff": float(np.mean(adj(c["yT"], c["xT"])) - np.mean(adj(c["yC"], c["xC"]))),
                  "t": float(cup.statistic), "p": float(cup.pvalue), "naiveT": float(naive.statistic), "naiveP": float(naive.pvalue)},
        "meta": {"effect": float(r.mean_effect_re), "se": float(r.sd_eff_w_re), "p": float(2 * stats.norm.sf(abs(z))),
                 "tau2": float(r.tau2), "q": float(r.q), "i2": float(max(0.0, r.i2))},
        "mixture": {"lambda": float(lam)},
        "delta": {"ratio": float(num.mean() / den.mean()), "se": float(np.sqrt(g @ cov @ g / len(num)))},
    }


def summary(inp):
    from statsmodels.stats.diagnostic import normal_ad
    d = inp["summary"]
    x = np.array(d["x"], float)
    out = {
        "mean": float(np.mean(x)), "median": float(np.median(x)),
        "mode": float(stats.mode(np.array(d["modeX"], float)).mode),
        "sd": float(np.std(x, ddof=1)), "sdPop": float(np.std(x, ddof=0)),
        "q1": float(np.percentile(x, 25)), "q3": float(np.percentile(x, 75)),
        "iqr": float(stats.iqr(x)), "mad": float(stats.median_abs_deviation(x)),
        "madScaled": float(stats.median_abs_deviation(x, scale="normal")),
    }
    kde = stats.gaussian_kde(x)  # Gaussian kernel, Scott's rule bandwidth
    out["kde"] = {"factor": float(kde.factor), "density": kde(np.array(d["kdeGrid"], float)).tolist()}
    (osm, osr), (slope, intercept, r) = stats.probplot(x, dist="norm")  # Filliben plotting positions
    out["qq"] = {"r": float(r), "slope": float(slope), "intercept": float(intercept), "theory": osm[[0, 1, 15, 29]].tolist(), "sample": osr[[0, 1, 15, 29]].tolist()}
    kde2 = stats.gaussian_kde(x, bw_method=kde.factor * 2)  # twice Scott's bandwidth
    out["kdeWide"] = kde2(np.array(d["kdeGrid"], float)).tolist()
    for name in ("normal", "skewed"):
        a, p = normal_ad(np.array(d[name], float))  # raw A squared, and a p-value from its small-sample adjustment
        out[name] = {"a2": float(a), "p": float(p)}
    for name in ("x", "skewed"):  # shape and outlier yardsticks on a tidy column and a lopsided one
        a = np.array(d[name], float)
        z = stats.zscore(a)  # ddof=0, as scipy does
        mz = 0.6745 * (a - np.median(a)) / stats.median_abs_deviation(a)  # Iglewicz-Hoaglin modified Z
        q1, q3 = np.percentile(a, [25, 75])
        lo, hi = q1 - 1.5 * (q3 - q1), q3 + 1.5 * (q3 - q1)
        out["outliers_" + name] = {
            "skew": float(stats.skew(a)), "skewAdj": float(stats.skew(a, bias=False)),
            "kurt": float(stats.kurtosis(a)), "kurtAdj": float(stats.kurtosis(a, bias=False)),
            "z": z[[0, 1, 15, 29]].tolist(), "zMax": float(np.max(np.abs(z))), "zFlag3": int(np.sum(np.abs(z) > 3)), "zFlag2": int(np.sum(np.abs(z) > 2)),
            "mz": mz[[0, 1, 15, 29]].tolist(), "mzFlag": int(np.sum(np.abs(mz) > 3.5)),
            "lo": float(lo), "hi": float(hi), "fenceFlag": int(np.sum((a < lo) | (a > hi))),
        }
    s = np.sort(x)[::-1]  # Pareto / ABC: biggest first, cumulative share of the total
    cum = np.cumsum(s) / s.sum()
    out["pareto"] = {
        "top20": float(cum[int(np.ceil(0.2 * len(s))) - 1]), "nA": int(np.searchsorted(cum, 0.8) + 1), "nB": int(np.searchsorted(cum, 0.95) + 1),
        "cum": cum[[0, 4, 29]].tolist(),
    }
    return out


def outliers(inp):
    d = inp["outliers"]
    g, pts = np.array(d["g"], float), np.array(d["pts"], float)
    ref, cur = np.array(d["ref"], float), np.array(d["cur"], float)
    n = len(g)
    G = np.abs(g - g.mean()).max() / g.std(ddof=1)
    t = stats.t.ppf(1 - 0.05 / (2 * n), n - 2)  # Grubbs two-sided critical value, from the t quantile
    crit = (n - 1) / np.sqrt(n) * np.sqrt(t * t / (n - 2 + t * t))
    from scipy.spatial.distance import mahalanobis
    vi = np.linalg.inv(np.cov(pts.T))
    d2 = np.array([mahalanobis(r, pts.mean(axis=0), vi) ** 2 for r in pts])
    edges = np.linspace(ref.min(), ref.max(), 11)  # PSI: 10 equal-width bins from the reference, outer bins open-ended
    e = np.histogram(np.clip(ref, edges[0], edges[-1]), edges)[0] / len(ref)
    a = np.histogram(np.clip(cur, edges[0], edges[-1]), edges)[0] / len(cur)
    e, a = np.maximum(e, 1e-4), np.maximum(a, 1e-4)
    return {
        "grubbs": {"G": float(G), "crit": float(crit), "tcrit": float(t)},
        "mahal": {"d2": d2[[0, 5, 12, 29]].tolist(), "cut": float(stats.chi2.ppf(0.975, 2)), "flag": int((d2 > stats.chi2.ppf(0.975, 2)).sum())},
        "drift": {"ks": float(stats.ks_2samp(ref, cur).statistic), "psi": float(np.sum((a - e) * np.log(a / e)))},
    }


def association(inp):
    from scipy.stats.contingency import association as assoc
    from sklearn.metrics import mutual_info_score, normalized_mutual_info_score
    d = inp["association"]
    pb = stats.pointbiserialr(d["bin"], d["val"])
    res = {"pointBiserial": {"r": float(pb.statistic), "p": float(pb.pvalue)}}
    for name in ("table", "table22"):
        t = np.array(d[name])
        c = stats.chi2_contingency(t, correction=False)
        res[name] = {"v": float(assoc(t, method="cramer", correction=False)), "chi2": float(c.statistic), "p": float(c.pvalue)}
    res["mi"] = {"nats": float(mutual_info_score(d["labA"], d["labB"])), "nmi": float(normalized_mutual_info_score(d["labA"], d["labB"]))}
    return res


def regression(inp):
    from sklearn.linear_model import ElasticNet, Lasso, Ridge
    d = inp["regression"]
    X, y = np.array(d["X"], float), np.array(d["y"], float)
    o = sm.OLS(y, sm.add_constant(X)).fit()
    res = {"ols": {"coef": o.params.tolist(), "se": o.bse.tolist(), "p": o.pvalues.tolist(), "r2": float(o.rsquared)}}
    px, py = np.array(d["px"], float), np.array(d["py"], float)
    V = np.vander(px, 4, increasing=True)  # 1, x, x^2, x^3
    pf = sm.OLS(py, V).fit()
    res["poly3"] = {"coef": pf.params.tolist(), "r2": float(pf.rsquared), "adjR2": float(pf.rsquared_adj)}
    r = Ridge(alpha=5.0).fit(X, y)  # penalty on slopes only, intercept not penalised
    res["ridge"] = {"alpha": 5.0, "intercept": float(r.intercept_), "coef": r.coef_.tolist()}
    la = Lasso(alpha=0.4, tol=1e-14, max_iter=1_000_000).fit(X, y)
    res["lasso"] = {"alpha": 0.4, "intercept": float(la.intercept_), "coef": la.coef_.tolist()}
    en = ElasticNet(alpha=0.4, l1_ratio=0.5, tol=1e-14, max_iter=1_000_000).fit(X, y)
    res["enet"] = {"alpha": 0.4, "l1Ratio": 0.5, "intercept": float(en.intercept_), "coef": en.coef_.tolist()}
    return res


def counts(inp):
    d = inp["counts"]  # Poisson GLM, log link: statsmodels GLM(y, [1, X], family=Poisson()), Wald z tests
    r = sm.GLM(np.array(d["y"], float), sm.add_constant(np.array(d["X"], float)), family=sm.families.Poisson()).fit()
    return {"coef": r.params.tolist(), "se": r.bse.tolist(), "p": r.pvalues.tolist(), "deviance": float(r.deviance)}


def classify(inp):
    d = inp["classify"]  # Logit and probit on [1, X]; probit through GLM Binomial(probit) so the standard errors use expected information, like the sandbox
    X, y = sm.add_constant(np.array(d["X"], float)), np.array(d["y"], float)
    lg = sm.Logit(y, X).fit(disp=0, tol=1e-12, maxiter=200)
    pr = sm.GLM(y, X, family=sm.families.Binomial(link=sm.families.links.Probit())).fit(tol=1e-12, maxiter=200)
    return {
        "logit": {"coef": lg.params.tolist(), "se": lg.bse.tolist(), "p": lg.pvalues.tolist(), "loglik": float(lg.llf)},
        "probit": {"coef": pr.params.tolist(), "se": pr.bse.tolist(), "p": pr.pvalues.tolist(), "loglik": float(pr.llf)},
    }


def conformal(inp):
    d = inp["conformal"]  # split conformal: the ceil((n+1)(1-alpha))-th smallest absolute residual, np.sort(scores)[k - 1]
    s, n = np.sort(np.array(d["scores"], float)), len(d["scores"])
    return [{"alpha": a, "q": float(s[int(np.ceil((n + 1) * (1 - a))) - 1])} for a in d["alphas"]]


def survival(inp):
    from lifelines import CoxPHFitter, KaplanMeierFitter, NelsonAalenFitter
    from lifelines.statistics import logrank_test
    d = inp["survival"]  # lifelines: KaplanMeierFitter, NelsonAalenFitter, logrank_test (two groups), CoxPHFitter (no ties, so Efron = Breslow)
    ev, g, x = np.array(d["event"]), np.array(d["group"]), np.array(d["x"], float)
    res = {}
    for name, key in (("exact", "time"), ("tied", "tiedTime")):
        t = np.array(d[key], float)
        km = KaplanMeierFitter().fit(t, ev)
        na = NelsonAalenFitter().fit(t, ev)
        et = np.unique(t[ev == 1])
        lr = logrank_test(t[g == 0], t[g == 1], ev[g == 0], ev[g == 1])
        res[name] = {
            "eventTimes": et.tolist(),
            "surv": km.survival_function_at_times(et).tolist(),
            "median": float(km.median_survival_time_),
            "cumHazard": na.cumulative_hazard_at_times(et).tolist(),
            "logrank": {"chi2": float(lr.test_statistic), "p": float(lr.p_value)},
        }
    cph = CoxPHFitter().fit(__import__("pandas").DataFrame({"t": d["time"], "e": ev, "x": x}), "t", "e", fit_options={"precision": 1e-13, "r_precision": 1e-13, "max_steps": 500})
    res["cox"] = {"coef": float(cph.params_["x"]), "se": float(cph.standard_errors_["x"]), "p": float(cph.summary["p"]["x"])}
    from lifelines import CoxTimeVaryingFitter  # start-stop rows, no ties
    tv = __import__("pandas").DataFrame(d["tv"])
    ctv = CoxTimeVaryingFitter().fit(tv, id_col="id", event_col="event", start_col="start", stop_col="stop", fit_options={"precision": 1e-13, "r_precision": 1e-13, "max_steps": 500})
    res["tvCox"] = {"coef": float(ctv.params_["x"]), "se": float(ctv.standard_errors_["x"]), "p": float(ctv.summary["p"]["x"])}
    return res


def timeseries(inp):
    import pandas as pd
    from statsmodels.tsa.holtwinters import ExponentialSmoothing
    from statsmodels.tsa.statespace.structural import UnobservedComponents
    d = inp["timeseries"]
    ma = pd.Series(d["ma"]["y"], dtype=float).rolling(d["ma"]["window"]).mean()  # trailing window; the first window-1 values are NaN
    h = d["hw"]; y, m = np.array(h["y"], float), h["m"]  # additive Holt-Winters, fixed smoothing weights, known start values from the first two seasons
    l0 = y[:m].mean()
    fit = ExponentialSmoothing(y, trend="add", seasonal="add", seasonal_periods=m, initialization_method="known", initial_level=l0,
                               initial_trend=(y[m:2 * m].mean() - l0) / m, initial_seasonal=y[:m] - l0).fit(
        smoothing_level=h["alpha"], smoothing_trend=h["beta"], smoothing_seasonal=h["gamma"], optimized=False)
    k = inp["timeseries"]["kalman"]  # local-level model, exact diffuse start; params are [sigma2.irregular, sigma2.level]
    kf = UnobservedComponents(np.array(k["y"], float), "llevel").filter([k["r"], k["q"]])
    from statsmodels.tsa.stattools import grangercausalitytests
    g = inp["timeseries"]["granger"]  # does x help predict y? F test on `lag` lags of x, with y's own `lag` lags in both models
    gr = grangercausalitytests(np.column_stack([g["y"], g["x"]]), maxlag=g["lag"])[g["lag"]][0]["ssr_ftest"]
    pn = inp["timeseries"]["panel"]  # slope with a separate intercept per entity (fixed effects) vs one shared intercept (pooled)
    px, py, pid = np.array(pn["x"], float), np.array(pn["y"], float), np.array(pn["id"])
    fe = sm.OLS(py, np.column_stack([px, (pid[:, None] == np.unique(pid)[None, :]).astype(float)])).fit()
    pooled = sm.OLS(py, sm.add_constant(px)).fit()
    return {
        "granger": {"f": float(gr[0]), "p": float(gr[1])},
        "panel": {"fe": float(fe.params[0]), "pooled": float(pooled.params[1])},
        "ma": [None if np.isnan(v) else float(v) for v in ma],
        "hw": {"fitted": fit.fittedvalues.tolist(), "forecast": fit.forecast(h["h"]).tolist()},
        "kalman": kf.filtered_state[0].tolist(),
    }


def cluster(inp):
    from sklearn.cluster import KMeans
    from sklearn.metrics import silhouette_score
    d, res = inp["cluster"], {}
    for name in ("separated", "overlapping"):  # same start centres, one start, plain Lloyd steps to exact convergence
        X, init = np.array(d[name]["X"], float), np.array(d[name]["init"], float)
        km = KMeans(n_clusters=d["k"], init=init, n_init=1, algorithm="lloyd", max_iter=500, tol=0).fit(X)
        res[name] = {"inertia": float(km.inertia_), "labels": km.labels_.tolist(), "centers": km.cluster_centers_.tolist(),
                     "silhouette": float(silhouette_score(X, km.labels_))}
    return res


def dimred(inp):
    from sklearn.decomposition import PCA
    d = inp["dimred"]
    X = np.array(d["X"], float)  # full eigen-decomposition of the covariance (n-1), keep the top k; signs of components are arbitrary
    pca = PCA(n_components=d["k"], svd_solver="full").fit(X)
    return {"variance": pca.explained_variance_.tolist(), "ratio": pca.explained_variance_ratio_.tolist(),
            "components": pca.components_.tolist(), "scores": pca.transform(X).tolist()}


def latent(inp):
    from scipy.linalg import cholesky, solve_triangular
    d = inp["latent"]
    X, Y, T = np.array(d["X"], float), np.array(d["Y"], float), np.array(d["table"], float)
    p = X.shape[1]  # canonical correlations = singular values of Lx^-1 Sxy Ly^-T, Lx and Ly the Cholesky factors of the within-set covariances
    S = np.cov(np.column_stack([X, Y]).T)
    Lx, Ly = cholesky(S[:p, :p], lower=True), cholesky(S[p:, p:], lower=True)
    K = solve_triangular(Lx, S[:p, p:], lower=True)
    K = solve_triangular(Ly, K.T, lower=True).T
    canon = np.linalg.svd(K, compute_uv=False)
    n = T.sum()  # correspondence analysis: singular values of the standardised residuals; total inertia = chi-square / n
    P = T / n
    r, c = P.sum(1), P.sum(0)
    sv = np.linalg.svd((P - np.outer(r, c)) / np.sqrt(np.outer(r, c)), compute_uv=False)
    chi2 = stats.chi2_contingency(T, correction=False)
    from sklearn.cross_decomposition import PLSRegression  # one PLS component (no rescaling) vs one principal component regression, both in-sample R-squared
    from sklearn.decomposition import PCA
    from sklearn.linear_model import LinearRegression
    y = np.array(d["y"], float)
    pls = PLSRegression(n_components=1, scale=False).fit(X, y)
    pc1 = PCA(n_components=1, svd_solver="full").fit_transform(X)
    return {"plsR2": float(pls.score(X, y)), "pcrR2": float(LinearRegression().fit(pc1, y).score(pc1, y)), "canon": canon.tolist(), "inertias": (sv ** 2).tolist(), "totalInertia": float(chi2.statistic / n), "chi2": float(chi2.statistic), "p": float(chi2.pvalue)}


def journeys(inp):
    from itertools import permutations
    d = inp["journeys"]
    b, a = np.array(d["funnel"]["before"], float), np.array(d["funnel"]["after"], float)
    logs = np.log(a / b)  # overall = product of step rates, so the log change splits into one share per step
    funnel = {"before": float(b.prod()), "after": float(a.prod()), "logChange": float(logs.sum()), "shares": (logs / logs.sum()).tolist()}
    m = d["markov"]  # first-order chain: start -> channels -> conv / null; conversion probability from the fundamental matrix N = (I - Q)^-1
    chans = m["channels"]
    states = ["start"] + chans
    idx = {s: i for i, s in enumerate(states)}
    def conv_prob(removed=None):
        Q, R = np.zeros((len(states), len(states))), np.zeros(len(states))  # R = probability of absorbing in conv
        tot = np.zeros(len(states))
        for r in m["paths"]:
            seq = ["start"] + r["path"] + ["conv" if r["conv"] else "null"]
            for u, v in zip(seq[:-1], seq[1:]):
                tot[idx[u]] += r["n"]
                if v == "conv":
                    R[idx[u]] += r["n"]
                elif v != "null" and v != removed:
                    Q[idx[u], idx[v]] += r["n"]
        t = np.where(tot > 0, tot, 1)
        Q, R = Q / t[:, None], R / t
        return float(np.linalg.solve(np.eye(len(states)) - Q, R)[0])
    base = conv_prob()
    markov = {"base": base, "removal": {c: 1 - conv_prob(c) / base for c in chans}}
    v, n = d["shapley"]["values"], len(d["shapley"]["players"])
    phi = np.zeros(n)  # average marginal contribution over every join order
    perms = list(permutations(range(n)))
    for order in perms:
        mask = 0
        for i in order:
            phi[i] += v[mask | 1 << i] - v[mask]
            mask |= 1 << i
    return {"funnel": funnel, "markov": markov, "shapley": (phi / len(perms)).tolist()}


def network(inp):
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import dijkstra as sp_dijkstra
    d = inp["network"]
    n = d["n"]
    A = np.zeros((n, n))
    for u, v in d["edges"]:
        A[u, v] = 1
    out = A.sum(axis=1)
    M = np.where(out[:, None] > 0, A / np.where(out > 0, out, 1)[:, None], 1.0 / n).T  # column-stochastic, dangling pages link to all
    damping = 0.85
    pr = np.linalg.solve(np.eye(n) - damping * M, np.full(n, (1 - damping) / n))  # exact solution of r = d M r + (1-d)/n
    W = np.zeros((n, n))
    for u, v, w in d["roads"]:
        W[u, v] = W[v, u] = w
    dist = sp_dijkstra(csr_matrix(W), directed=False, indices=d["source"])
    return {"pagerank": pr.tolist(), "dijkstra": [None if np.isinf(v) else float(v) for v in dist]}


def signal(inp):
    x = np.array(inp["signal"]["x"], float)
    return {"amplitude": np.abs(np.fft.fft(x)).tolist()}


def spatial(inp):
    d = inp["spatial"]
    z, W = np.array(d["values"], float), np.array(d["w"], float)
    n, S0 = len(z), W.sum()
    S1 = 0.5 * ((W + W.T) ** 2).sum()
    S2 = ((W.sum(axis=1) + W.sum(axis=0)) ** 2).sum()
    dz = z - z.mean()
    I = n / S0 * (dz @ W @ dz) / (dz @ dz)
    EI = -1 / (n - 1)
    var = (n * n * S1 - n * S2 + 3 * S0 ** 2) / ((n * n - 1) * S0 ** 2) - EI ** 2  # normality assumption
    zs = (I - EI) / np.sqrt(var)
    return {"I": float(I), "expected": float(EI), "variance": float(var), "z": float(zs), "p": float(2 * stats.norm.sf(abs(zs)))}


def text(inp):
    from sklearn.feature_extraction.text import TfidfVectorizer  # defaults: smooth idf, l2 norm
    v = TfidfVectorizer()
    m = v.fit_transform(inp["text"]["docs"]).toarray()
    return {"vocab": v.get_feature_names_out().tolist(), "matrix": m.tolist(), "idf": v.idf_.tolist()}


def decisions(inp):
    from scipy.integrate import quad
    from scipy.optimize import linprog
    d = inp["decisions"]
    lp = []
    for q in d["lp"]:  # maximise c.x  <=>  minimise -c.x
        r = linprog(-np.array(q["c"], float), A_ub=np.array(q["A"], float), b_ub=np.array(q["b"], float), bounds=(0, None), method="highs")
        lp.append({"x": r.x.tolist(), "value": float(-r.fun)})
    e = d["erlang"]
    load = e["calls"] * e["ahtSec"] / e["hourSec"]
    erl = []
    for c in e["agents"]:  # Erlang B from the Poisson pmf/cdf, then C = B / (1 - rho (1 - B))
        B = stats.poisson.pmf(c, load) / stats.poisson.cdf(c, load)
        C = B / (1 - (load / c) * (1 - B))
        erl.append({"pWait": float(C), "avgWait": float(C * e["ahtSec"] / (c - load)), "serviceLevel": float(1 - C * np.exp(-(c - load) * e["target"] / e["ahtSec"]))})
    evpi = [float(quad(lambda x: x * stats.norm.pdf(x, q["mu"], q["sd"]), 0, np.inf)[0] - max(q["mu"], 0)) for q in d["evpi"]]  # E[max(gap, 0)] - max(E[gap], 0)

    def best(wins, tries):  # P(option i is the largest) with Beta(1 + wins, 1 + losses) posteriors
        bs = [stats.beta(1 + w, 1 + n - w) for w, n in zip(wins, tries)]
        return [float(quad(lambda x: bs[i].pdf(x) * np.prod([b.cdf(x) for j, b in enumerate(bs) if j != i]), 0, 1, epsabs=1e-12, epsrel=1e-12, limit=200)[0]) for i in range(len(bs))]

    b = d["bandit"]
    mc = d["mc"]
    return {"lp": lp, "erlang": erl, "evpi": evpi, "bandit": {"probBest": best(b["wins"], b["tries"]), "probBest2": best(b["wins2"], b["tries2"])},
            "mc": {"quantiles": [float(np.quantile(np.array(mc["x"]), q)) for q in mc["qs"]]}}


def prep(inp):
    d = inp["prep"]
    x = np.array(d["x"], float)
    sc = np.array(d["scores"], float)
    n = len(sc)
    pro, det = np.mean(sc >= 9), np.mean(sc <= 6)  # NPS: promoters score 9-10, detractors 0-6
    bc, lam = stats.boxcox(x)
    top2 = [[int(np.sum(np.array(d[k]) >= 4)), int(np.sum(np.array(d[k]) <= 3))] for k in ("ratingsA", "ratingsB")]
    return {
        "winsor": stats.mstats.winsorize(x, limits=(0.05, 0.1)).data.tolist(),
        "trimMean": float(stats.trim_mean(x, 0.1)),
        "nps": float(100 * (pro - det)), "npsSe": float(100 * np.sqrt((pro + det - (pro - det) ** 2) / n)),
        "boxcoxLambda": float(lam), "boxcox": bc[[0, 1, 15, 39]].tolist(),
        "top2": top2, "top2Chi": float(stats.chi2_contingency(top2, correction=False)[0]),
    }


def rb2(inp):
    from statsmodels.stats.power import NormalIndPower
    from statsmodels.stats.proportion import proportion_confint, proportions_ztest
    from statsmodels.stats.multitest import multipletests
    d = inp["rb2"]
    pr = d["props"]
    x, n = np.array([pr["x1"], pr["x2"]]), np.array([pr["n1"], pr["n2"]])
    z, p = proportions_ztest(x[::-1], n[::-1])  # group 2 first, so a positive z means group 2 is higher
    p1, p2 = x / n
    se = np.sqrt(p1 * (1 - p1) / n[0] + p2 * (1 - p2) / n[1])
    m, ps = d["mean"], d["propSize"]
    zz = stats.norm.ppf(1 - ps["alpha"] / 2) + stats.norm.ppf(ps["power"])
    e = d["effect"]
    a, b = np.array(e["a"]), np.array(e["b"])
    sp = np.sqrt(((len(a) - 1) * a.var(ddof=1) + (len(b) - 1) * b.var(ddof=1)) / (len(a) + len(b) - 2))
    cd = (b.mean() - a.mean()) / sp
    nn = len(a) + len(b) - 2  # exact small-sample factor, to check the approximation used in the app
    j = float(np.exp(special.gammaln(nn / 2) - special.gammaln((nn - 1) / 2)) / np.sqrt(nn / 2))
    w = d["wilson"]
    lo, hi = proportion_confint(w["x"], w["n"], alpha=0.05, method="wilson")
    sr = d["srm"]
    ch = stats.chisquare(sr["obs"], [s * sum(sr["obs"]) for s in sr["shares"]])
    return {
        "twoProp": {"z": float(z), "p": float(p), "lo": float(p2 - p1 - 1.959963984540054 * se), "hi": float(p2 - p1 + 1.959963984540054 * se)},
        "sizeMean": float(NormalIndPower().solve_power(effect_size=m["delta"] / m["sd"], alpha=m["alpha"], power=m["power"], ratio=1, alternative="two-sided")),
        "sizeProps": float(zz**2 * (ps["p1"] * (1 - ps["p1"]) + ps["p2"] * (1 - ps["p2"])) / (ps["p1"] - ps["p2"]) ** 2),
        "wilson": {"lo": float(lo), "hi": float(hi)},
        "cohenD": float(cd), "hedgesG": float(cd * j),
        "holm": multipletests(d["holm"], method="holm")[1].tolist(),
        "srm": {"chi2": float(ch.statistic), "p": float(ch.pvalue)},
    }


def rb3(inp):
    import statsmodels.api as sm
    from statsmodels.stats.outliers_influence import variance_inflation_factor
    d = inp["rb3"]
    f = d["fisher"]
    zc = stats.norm.ppf(1 - (1 - f["level"]) / 2)
    zr, se = np.arctanh(f["r"]), 1 / np.sqrt(f["n"] - 3)
    x, y, z = (np.array(d["partial"][k]) for k in "xyz")
    zz = sm.add_constant(z)
    rx, ry = sm.OLS(x, zz).fit().resid, sm.OLS(y, zz).fit().resid
    X = sm.add_constant(np.array(d["vif"]).T)
    return {
        "fisher": {"lo": float(np.tanh(zr - zc * se)), "hi": float(np.tanh(zr + zc * se))},
        "partial": float(np.corrcoef(rx, ry)[0, 1]),
        "vif": [float(variance_inflation_factor(X, i + 1)) for i in range(X.shape[1] - 1)],
    }


CASES = {"rb3": rb3, "rb2": rb2, "prep": prep, "outliers": outliers, "summary": summary, "correlation": correlation, "did": did, "its": its, "rdd": rdd, "iv": iv, "evalue": evalue, "parametric": parametric, "ancova": ancova, "manova": manova, "nonparametric": nonparametric, "multiple": multiple, "association": association, "regression": regression, "counts": counts, "classify": classify, "conformal": conformal, "survival": survival, "timeseries": timeseries, "cluster": cluster, "dimred": dimred, "latent": latent, "journeys": journeys, "network": network, "signal": signal, "spatial": spatial, "text": text, "decisions": decisions}

for _f in sorted((Path(__file__).resolve().parent).glob("rb[56]*_ref.py")):  # rb5/rb6 helpers keep their own reference code
    _m = runpy.run_path(str(_f))
    CASES[_f.name.split("_")[0]] = (lambda r, k: lambda inp: r(inp[k]))(_m["run"], _f.name.split("_")[0])

out = {
    "distributions": {
        "normalCdf": float(stats.norm.cdf(1.96)),
        "tCdf": float(stats.t.cdf(2, 10)),
        "chi2Sf": float(stats.chi2.sf(3.84, 1)),
        "fSf": float(stats.f.sf(4, 2, 10)),
        "betaInc": float(special.betainc(2, 3, 0.4)),
        "gammaInc": float(special.gammainc(2, 1.5)),
    }
}
for name, fn in CASES.items():
    out[name] = fn(inputs)

(FIX / "stats-reference.json").write_text(json.dumps(out, indent=2) + "\n")
print(f"wrote {FIX / 'stats-reference.json'}")
