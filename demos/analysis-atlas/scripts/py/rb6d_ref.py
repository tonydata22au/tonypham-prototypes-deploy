"""Reference values for rb6d (Van Westendorp price sensitivity meter and MaxDiff count scores).
Independent of the TS port: numpy broadcasting and scipy.stats, written to the same definitions.

Van Westendorp definitions (from the pricesensitivitymeter package docs, man/psm_analysis.Rd and R/psm_data_processing.R):
  - A respondent is kept only if too cheap < cheap < expensive < too expensive (strictly).
  - tooCheap(x)  = share of kept respondents whose "too cheap" price is at least x.
  - cheap(x)     = share whose "bargain" price is at least x;      notCheap(x) = 1 - cheap(x).
  - expensive(x) = share whose "getting expensive" price is at most x;   notExpensive(x) = 1 - expensive(x).
  - tooExp(x)    = share whose "too expensive" price is at most x.
  - PMC = crossing of notCheap and tooCheap;  PME = crossing of tooExp and notExpensive;
    IDP = crossing of expensive and cheap;     OPP = crossing of tooCheap and tooExp.
  - A crossing is a sign change of the difference of two curves on the price grid, placed by linear interpolation.
    If the curves change sign more than once, the lowest crossing is used (the package default, intersection_method = "min").
    If they never change sign, there is no crossing (None here, NaN in TS).
"""
import json
import numpy as np
from scipy.stats import spearmanr


def _inputs():
    rng = np.random.default_rng(42)
    n = 120
    base = 10 * np.exp(0.15 * rng.standard_normal(n))
    offs = np.array([-1.5, -0.5, 0.5, 1.5]) * 0.15
    rows = base[:, None] * np.exp(offs[None, :] + 0.05 * rng.standard_normal((n, 4)))
    rows = np.round(rows, 2)
    items = 6
    u = [1.2, 0.8, 0.3, 0.0, -0.5, -1.1]
    tasks = []
    for _ in range(40):
        shown = [int(v) for v in rng.choice(items, size=4, replace=False)]
        best = shown[int(rng.integers(0, 4))]
        worst = [s for s in shown if s != best][int(rng.integers(0, 3))]
        tasks.append({"shown": shown, "best": best, "worst": worst})
    return {
        "psm": {"rows": rows.tolist(), "step": 0.01, "hi": 40.0},
        "psmNone": {"rows": rows.tolist(), "step": 0.5, "lo": 40.0, "hi": 50.0},
        "maxdiff": {"items": items, "tasks": tasks, "truth": u},
    }


INPUTS = _inputs()


def _grid(step, hi, lo=0.0):
    k = np.arange(0, int(round((hi - lo) / step)) + 1)
    return lo + k * step


def _cross(g, a, b):
    d = a - b
    s = np.sign(d)
    idx = np.nonzero(s[1:] != s[:-1])[0]
    if idx.size == 0:
        return None
    i = idx[0]
    x1, x2, y1, y2 = g[i], g[i + 1], d[i], d[i + 1]
    return float(x1 - y1 * (x2 - x1) / (y2 - y1)) if y2 != y1 else float((x1 + x2) / 2)


def psm(inp):
    r = np.asarray(inp["rows"], float)
    keep = (r[:, 0] < r[:, 1]) & (r[:, 1] < r[:, 2]) & (r[:, 2] < r[:, 3])
    k = r[keep]
    g = _grid(inp["step"], inp["hi"], inp.get("lo", 0.0))
    too_cheap = (k[:, 0][:, None] >= g[None, :]).mean(0)
    cheap = (k[:, 1][:, None] >= g[None, :]).mean(0)
    expensive = (k[:, 2][:, None] <= g[None, :]).mean(0)
    too_exp = (k[:, 3][:, None] <= g[None, :]).mean(0)
    return {"nValid": int(keep.sum()),
            "pmc": _cross(g, 1 - cheap, too_cheap), "pme": _cross(g, too_exp, 1 - expensive),
            "idp": _cross(g, expensive, cheap), "opp": _cross(g, too_cheap, too_exp),
            "tooCheapAt10": float(too_cheap[int(round((10 - inp.get("lo", 0.0)) / inp["step"]))]) if inp.get("lo", 0.0) == 0 else None}


def maxdiff(inp):
    n = inp["items"]
    shown = np.zeros(n)
    best = np.zeros(n)
    worst = np.zeros(n)
    for t in inp["tasks"]:
        for j in t["shown"]:
            shown[j] += 1
        best[t["best"]] += 1
        worst[t["worst"]] += 1
    score = np.where(shown > 0, (best - worst) / np.where(shown > 0, shown, 1), 0.0)
    u = np.asarray(inp["truth"], float)
    return {"shown": shown.tolist(), "score": score.tolist(),
            "pearson": float(np.corrcoef(score, u)[0, 1]), "spearman": float(spearmanr(score, u).statistic)}


def run(inp):
    return {"psm": psm(inp["psm"]), "psmNone": psm(inp["psmNone"]), "maxdiff": maxdiff(inp["maxdiff"])}


if __name__ == "__main__":
    print(json.dumps(run(INPUTS)))
