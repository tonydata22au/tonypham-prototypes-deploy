"""Reference values for rb5a (seasonal naive, ETS(A,A,N)). Independent of the TS port: statsmodels ETSModel and plain numpy."""
import json
import numpy as np
from statsmodels.tsa.exponential_smoothing.ets import ETSModel

INPUTS = {
    "snaive": {"y": [10, 14, 18, 12, 11, 15, 19, 13, 12, 16, 20, 14, 13], "m": 4, "h": 6},
    "drift": {"y": [5, 6, 9, 8, 12, 14], "h": 3},
    "ets": {"y": [10, 12, 13, 15, 18, 17, 21, 22, 25, 24, 28, 30], "alpha": 0.4, "beta": 0.2, "l0": 9.0, "b0": 1.5, "h": 3,
            "alphas": [0.1, 0.3, 0.5, 0.7, 0.9], "betas": [0.05, 0.1, 0.2, 0.4]},
}


def run(inp):
    s, d, e = inp["snaive"], inp["drift"], inp["ets"]
    y = np.asarray(s["y"], float)
    snaive = [float(y[len(y) - s["m"] + (k % s["m"])]) for k in range(s["h"])]
    yd = np.asarray(d["y"], float)
    drift = [float(yd[-1] + (k + 1) * (yd[-1] - yd[0]) / (len(yd) - 1)) for k in range(d["h"])]
    ye = np.asarray(e["y"], float)
    res = ETSModel(ye, error="add", trend="add", seasonal=None).smooth([e["alpha"], e["beta"], e["l0"], e["b0"]])
    best = None
    for a in e["alphas"]:
        for b in e["betas"]:
            if b > a:  # error-correction form: beta = alpha x Holt weight, so beta <= alpha
                continue
            sse = float(ETSModel(ye, error="add", trend="add", seasonal=None).smooth([a, b, e["l0"], e["b0"]]).sse)
            if best is None or sse < best[2]:
                best = (a, b, sse)
    return {"snaive": snaive, "drift": drift,
            "ets": {"sse": float(res.sse), "forecast": [float(v) for v in res.forecast(e["h"])],
                    "best_alpha": best[0], "best_beta": best[1], "best_sse": best[2]}}


if __name__ == "__main__":
    print(json.dumps(run(INPUTS)))
