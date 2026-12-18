"""Reference values for rb6a (first-, last-, linear-touch credit and Markov removal-effect credit). Plain numpy, independent of the TS port:
heuristics use a journeys x channels count matrix; Markov uses the fundamental matrix N = (I - Q)^-1 of an absorbing chain."""
import json
import numpy as np


def _make_big():
    rng = np.random.default_rng(42)
    paths, conv = [], []
    for _ in range(400):
        length = int(rng.integers(1, 5))
        path = []
        for t in range(length):
            if t == 0:
                path.append(int(rng.integers(0, 2)) if rng.random() < 0.6 else int(rng.integers(0, 4)))
            else:
                path.append(int(rng.integers(2, 4)) if rng.random() < 0.7 else int(rng.integers(0, 4)))
        p = 0.03 + 0.15 * (3 in path) + 0.075 * (2 in path) + 0.0375 * (0 in path)
        paths.append(path)
        conv.append(int(rng.random() < p))
    return {"k": 4, "paths": paths, "conv": conv}


INPUTS = {
    "small": {"k": 3, "paths": [[0, 1], [1], [0], [2], [1, 2], [0, 1, 2], [2, 2]], "conv": [1, 0, 1, 0, 1, 1, 0]},
    "big": _make_big(),
}


def _heuristics(d):
    k = d["k"]
    conv = np.asarray(d["conv"], bool)
    paths = [p for p, c in zip(d["paths"], conv) if c]
    first, last, linear = np.zeros(k), np.zeros(k), np.zeros(k)
    for p in paths:
        first[p[0]] += 1
        last[p[-1]] += 1
        linear += np.bincount(p, minlength=k) / len(p)
    return first, last, linear


def _p_conv(counts, removed=None):
    """counts: (k+1) x (k+3) = from [start, ch...] to [start(unused), ch..., conv, null]. Moves into the removed channel become null."""
    c = counts.astype(float).copy()
    k1 = c.shape[0]
    if removed is not None:
        c[:, -1] += c[:, 1 + removed]
        c[:, 1 + removed] = 0
    tot = c.sum(axis=1, keepdims=True)
    p = np.divide(c, tot, out=np.zeros_like(c), where=tot > 0)
    q, r = p[:, :k1], p[:, k1:]
    n = np.linalg.inv(np.eye(k1) - q)
    return float((n @ r)[0, 0])


def _markov(d):
    k = d["k"]
    counts = np.zeros((k + 1, k + 3))
    for p, c in zip(d["paths"], d["conv"]):
        seq = [0] + [x + 1 for x in p]
        for a, b in zip(seq[:-1], seq[1:]):
            counts[a, b] += 1
        counts[seq[-1], k + 1 if c else k + 2] += 1
    base = _p_conv(counts)
    effects = np.array([base - _p_conv(counts, removed=i) for i in range(k)])
    total = float(sum(d["conv"]))
    credits = effects / effects.sum() * total if effects.sum() > 0 else np.zeros(k)
    return base, effects, credits


def run(inp):
    out = {}
    for name, d in inp.items():
        f, l, li = _heuristics(d)
        base, eff, cred = _markov(d)
        out[name] = {"first": f.tolist(), "last": l.tolist(), "linear": li.tolist(), "p_all": base,
                     "effects": eff.tolist(), "credits": cred.tolist(), "conversions": int(sum(d["conv"]))}
    return out


if __name__ == "__main__":
    print(json.dumps(run(INPUTS)))
