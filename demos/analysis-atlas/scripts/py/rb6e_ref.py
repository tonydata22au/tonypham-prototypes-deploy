"""Reference values for rb6e (choice-based conjoint, newsvendor). Independent of the TS port:
statsmodels ConditionalLogit + scipy minimize for the conjoint fit; scipy norm.ppf and quad for the newsvendor."""
import json
import numpy as np
from scipy import integrate, optimize
from scipy.stats import norm
from statsmodels.discrete.conditional_models import ConditionalLogit


def _cbc_inputs():
    rng = np.random.default_rng(42)
    n = 300  # one row = one choice task answered by one person
    price = rng.choice([20, 25, 30, 35, 40], size=(n, 3)).astype(float)
    feat = rng.integers(0, 2, size=(n, 3)).astype(float)
    u = -0.06 * price + 0.9 * feat + rng.gumbel(size=(n, 3))  # standard Gumbel errors (scale 1)
    return {"price": price.tolist(), "feat": feat.tolist(), "choice": np.argmax(u, axis=1).tolist()}


INPUTS = {
    "cbc": _cbc_inputs(),
    "nv": {"mu": 100.0, "sd": 20.0, "price": 12.0, "cost": 6.0, "salvage": 2.0, "qs": [60.0, 100.0, 120.0, 140.0]},
}


def _cbc(inp):
    price, feat, choice = np.asarray(inp["price"]), np.asarray(inp["feat"]), np.asarray(inp["choice"])
    n, k = price.shape
    # price is centred at 30 so the optimiser is well scaled; centring inside a task changes nothing in a choice model
    x = np.column_stack([(price - 30).ravel(), feat.ravel()])
    y = (np.arange(k)[None, :] == choice[:, None]).ravel().astype(int)
    groups = np.repeat(np.arange(n), k)
    res = ConditionalLogit(y, x, groups=groups).fit(disp=0)
    xs = x.reshape(n, k, 2)

    def nll(b):
        v = xs @ b
        return -(v[np.arange(n), choice] - np.log(np.exp(v).sum(axis=1))).sum()

    opt = optimize.minimize(nll, np.zeros(2), method="BFGS", options={"gtol": 1e-10})
    b = res.params
    return {"coef": [float(v) for v in b], "se": [float(v) for v in res.bse], "llf": float(res.llf),
            "scipy_coef": [float(v) for v in opt.x], "scipy_llf": float(-opt.fun),
            "wtp": float(-b[1] / b[0])}


def _nv(inp):
    mu, sd, p, c, s = inp["mu"], inp["sd"], inp["price"], inp["cost"], inp["salvage"]
    cu, co = p - c, c - s
    ratio = cu / (cu + co)
    z = float(norm.ppf(ratio))
    q_star = mu + z * sd

    def profit_quad(q):  # integrate the profit against the normal density: no closed form used
        f = lambda d: (p * min(q, d) + s * max(q - d, 0.0) - c * q) * norm.pdf(d, mu, sd)
        return float(integrate.quad(f, mu - 12 * sd, mu + 12 * sd, points=[q], limit=400)[0])

    def profit_closed(q):  # closed form with the standard normal loss function L(z) = pdf(z) - z (1 - cdf(z))
        zz = (q - mu) / sd
        loss = norm.pdf(zz) - zz * (1 - norm.cdf(zz))
        sales = mu - sd * loss
        return float(p * sales + s * (q - sales) - c * q)

    qs = inp["qs"]
    grid = np.linspace(mu - 4 * sd, mu + 4 * sd, 8001)
    best_grid = float(grid[np.argmax([profit_closed(q) for q in grid])])
    return {"cu": cu, "co": co, "ratio": ratio, "z": z, "q_star": float(q_star),
            "profit_star": profit_closed(q_star), "profit_star_quad": profit_quad(q_star),
            "profit_mean": profit_closed(mu), "profit_mean_quad": profit_quad(mu),
            "profit_at_qs": [profit_closed(q) for q in qs], "profit_at_qs_quad": [profit_quad(q) for q in qs],
            "grid_best_q": best_grid}


def run(inp):
    return {"cbc": _cbc(inp["cbc"]), "nv": _nv(inp["nv"])}


if __name__ == "__main__":
    print(json.dumps(run(INPUTS)))
