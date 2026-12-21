"""Reference values for rb5d (Cronbach's alpha, feature scaling, cluster quality checks). Independent of the TypeScript port.
The lead merges INPUTS under inputs.rb5d and run(INPUTS) under reference.rb5d."""
import json

import numpy as np
from scipy.spatial.distance import pdist
from sklearn.metrics import calinski_harabasz_score, davies_bouldin_score, silhouette_score
from sklearn.preprocessing import MinMaxScaler, OneHotEncoder, StandardScaler

_rng = np.random.default_rng(5)
_latent = _rng.normal(size=30)
_items = np.column_stack([0.8 * _latent + _rng.normal(size=30) for _ in range(4)] + [-0.8 * _latent + _rng.normal(size=30)])
_blobs = np.vstack([_rng.normal(c, 1.0, size=(10, 2)) for c in ([0, 0], [5, 0], [2, 5])])

INPUTS = {
    'items': np.round(_items, 6).tolist(),                       # 30 respondents x 5 items; the last item is reverse-keyed
    'scaleCols': np.round(np.column_stack([_rng.normal(40, 10, 12), _rng.normal(60000, 15000, 12)]), 4).tolist(),
    'categories': ['red', 'blue', 'red', 'green', 'blue', 'red'],
    'blobs': np.round(_blobs, 6).tolist(),
    'blobLabels': [0] * 10 + [1] * 10 + [2] * 10,
}


def run(inp):
    items = np.array(inp['items'])
    k = items.shape[1]
    alpha = k / (k - 1) * (1 - items.var(axis=0, ddof=1).sum() / items.sum(axis=1).var(ddof=1))
    flipped = items.copy()
    flipped[:, -1] = -flipped[:, -1]
    alpha_recoded = k / (k - 1) * (1 - flipped.var(axis=0, ddof=1).sum() / flipped.sum(axis=1).var(ddof=1))
    cols = np.array(inp['scaleCols'])
    shares = np.array([pdist(cols[:, [m]], 'sqeuclidean').sum() for m in range(cols.shape[1])])
    z = StandardScaler().fit_transform(cols)
    oh = OneHotEncoder(sparse_output=False).fit(np.array(inp['categories']).reshape(-1, 1))
    X, lab = np.array(inp['blobs']), np.array(inp['blobLabels'])
    return {
        'alpha': float(alpha),
        'alphaRecoded': float(alpha_recoded),
        'z': z.tolist(),
        'minmax': MinMaxScaler().fit_transform(cols).tolist(),
        'oneHot': oh.transform(np.array(inp['categories']).reshape(-1, 1)).tolist(),
        'oneHotLevels': oh.categories_[0].tolist(),
        'shares': (shares / shares.sum()).tolist(),
        'sharesAfterZ': (lambda s: (s / s.sum()).tolist())(np.array([pdist(z[:, [m]], 'sqeuclidean').sum() for m in range(z.shape[1])])),
        'silhouette': float(silhouette_score(X, lab)),
        'calinski': float(calinski_harabasz_score(X, lab)),
        'davies': float(davies_bouldin_score(X, lab)),
    }


if __name__ == '__main__':
    print(json.dumps(run(INPUTS)))
