"""Reference values for rb6b (permutation importance, partial dependence, price-volume-mix). Independent of the TS port:
scikit-learn LinearRegression / r2_score / partial_dependence with FIXED shuffles, and pandas for the revenue split."""
import json
import numpy as np
import pandas as pd
from sklearn.inspection import partial_dependence
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score


def _inputs():
    rng = np.random.default_rng(42)
    n, ntrain = 60, 40
    x1 = rng.normal(size=n)
    x2 = 0.8 * x1 + 0.6 * rng.normal(size=n)
    x3 = rng.normal(size=n)
    X = np.column_stack([x1, x2, x3])
    y = 1.5 * x1 + 1.0 * x2 + rng.normal(0, 1.0, n)
    ntest = n - ntrain
    perms = [rng.permutation(ntest).tolist() for _ in range(4)]
    return {
        "perm": {"X": X.round(6).tolist(), "y": y.round(6).tolist(), "ntrain": ntrain, "perms": perms, "grid": [-1.0, 0.0, 1.0]},
        "pvm": {"rows": [[10, 1000, 11, 1100], [40, 300, 38, 360], [25, 500, 25, 450]]},  # p0, q0, p1, q1
    }


INPUTS = _inputs()


def _pvm(df):
    p0, q0, p1, q1 = df.p0, df.q0, df.p1, df.q1
    Q0, Q1 = q0.sum(), q1.sum()
    price = ((p1 - p0) * q0).sum()
    volume = (Q1 - Q0) * (p1 * q0).sum() / Q0                      # base mix, new prices
    avg0 = (p0 * q0).sum() / Q0                                   # base average price
    mix = ((p1 - avg0) * (q1 - q0 / Q0 * Q1)).sum()               # (price gap to base average) x (volume gap to base mix)
    return price, volume, mix, (p1 * q1).sum() - (p0 * q0).sum()


def run(inp):
    d = inp["perm"]
    X, y, nt = np.asarray(d["X"]), np.asarray(d["y"]), d["ntrain"]
    m = LinearRegression().fit(X[:nt], y[:nt])
    Xt, yt = X[nt:], y[nt:]
    base = r2_score(yt, m.predict(Xt))

    def drop(cols):
        out = []
        for perm in d["perms"]:
            Xp = Xt.copy()
            Xp[:, cols] = Xt[np.asarray(perm)][:, cols]
            out.append(base - r2_score(yt, m.predict(Xp)))
        return float(np.mean(out))

    pd_res = partial_dependence(m, Xt, [0], custom_values={0: np.asarray(d["grid"])}, kind="average")
    df = pd.DataFrame(inp["pvm"]["rows"], columns=["p0", "q0", "p1", "q1"]).astype(float)
    price, volume, mix, total = _pvm(df)
    rev = df.rename(columns={"p0": "p1", "p1": "p0", "q0": "q1", "q1": "q0"})  # swap the base period
    rp, rv, rm, rt = _pvm(rev)
    assert abs(price + volume + mix - total) < 1e-9 and abs(rp + rv + rm - rt) < 1e-9
    return {
        "perm": {"coef": [float(c) for c in m.coef_], "intercept": float(m.intercept_), "base": float(base),
                 "drop1": drop([0]), "drop2": drop([1]), "drop3": drop([2]), "dropPair": drop([0, 1]),
                 "pdp": [float(v) for v in pd_res["average"][0]]},
        "pvm": {"price": float(price), "volume": float(volume), "mix": float(mix), "total": float(total),
                "rev": {"price": float(-rp), "volume": float(-rv), "mix": float(-rm), "total": float(-rt)}},
    }


if __name__ == "__main__":
    print(json.dumps(run(INPUTS)))
