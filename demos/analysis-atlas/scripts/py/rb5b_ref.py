"""Reference values for rb5b (Croston, SBA, Theta). Independent of the TypeScript port."""
import json
import numpy as np
from statsmodels.tsa.forecasting.theta import ThetaModel

INPUTS = {
    'croston': {
        'y': [0, 0, 5, 0, 0, 0, 7, 0, 4, 0, 0, 0, 0, 6, 0, 0, 5, 0, 0, 8, 0, 0, 0, 3, 0, 0, 0, 0, 9, 0],
        'alpha': 0.2,
    },
    'theta': {
        'y': [100 + 1.5 * t + 6 * np.sin(1.7 * t) + 3 * np.cos(0.4 * t * t) for t in range(48)],
        'h': 6,
    },
}


def croston(y, alpha):
    # Croston keeps two smoothed numbers, updated only when a sale happens.
    idx = [i for i, v in enumerate(y) if v > 0]
    z, p, last = y[idx[0]], idx[0] + 1.0, idx[0]
    for i in idx[1:]:
        z = alpha * y[i] + (1 - alpha) * z
        p = alpha * (i - last) + (1 - alpha) * p
        last = i
    return z, p


def run(inp):
    c = inp['croston']
    z, p = croston(c['y'], c['alpha'])
    t = inp['theta']
    res = ThetaModel(np.asarray(t['y']), deseasonalize=False).fit()
    return {
        'croston': {'size': z, 'interval': p, 'classic': z / p, 'sba': (1 - c['alpha'] / 2) * z / p},
        'theta': {'alpha': float(res.params['alpha']), 'b0': float(res.params['b0']),
                  'forecast': [float(v) for v in res.forecast(t['h'])]},
    }


if __name__ == '__main__':
    print(json.dumps(run(INPUTS)))
