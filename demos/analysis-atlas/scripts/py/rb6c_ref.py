"""Reference values for rb6c (Cohen's kappa, keyword coding, lexicon sentiment).
Kappa: scikit-learn cohen_kappa_score. Keyword and lexicon: plain python, written separately from the TS port."""
import json
import numpy as np
from sklearn.metrics import cohen_kappa_score

_r = np.random.default_rng(42)
_truth = _r.integers(0, 3, 40)
_a = np.where(_r.uniform(size=40) < 0.8, _truth, _r.integers(0, 3, 40))
_b = np.where(_r.uniform(size=40) < 0.7, _truth, _r.integers(0, 3, 40))
_x = _r.integers(0, 2, 40)
_flip = np.where(_r.uniform(size=40) < 0.9, 1 - _x, _x)

INPUTS = {
    "kappa": {"good": {"a": _a.tolist(), "b": _b.tolist()}, "negative": {"a": _x.tolist(), "b": _flip.tolist()},
              "skewed": {"a": [0] * 18 + [1, 0], "b": [0] * 17 + [1, 0, 0]}},
    "keyword": {
        "texts": ["the price is too high", "great support team", "so pricey for what you get", "cheap looking box", "i cannot afford this",
                  "delivery was late", "the cost of shipping hurt", "love the colour", "overpriced and slow", "price match please",
                  "fast delivery", "steep monthly fee"],
        "truth": [1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
        "list": ["price", "cost", "pricey", "overpriced"],
    },
    "lexicon": {
        "lexicon": {"good": 2, "great": 3, "love": 3, "bad": -2, "awful": -3, "hate": -3},
        "neg": ["not", "never"], "boost_words": ["very", "really"],
        "texts": ["the food was good", "not good at all", "very good", "not very good", "never bad", "i hate it", "really awful stuff", "total banger", "not bad", "love love"],
        "labels": [1, 0, 1, 0, 1, 0, 0, 1, 1, 1],
        "settings": [{"strength": 1.0, "boost": 1.5}, {"strength": 0.0, "boost": 1.0}, {"strength": 0.5, "boost": 2.0}],
    },
}


def score_text(text, lex, neg, boost_words, strength, boost):
    total, flip, big = 0.0, False, False
    for tok in text.split():
        if tok in neg:
            flip = True
        elif tok in boost_words:
            big = True
        elif tok in lex:
            v = lex[tok] * (boost if big else 1.0) * (1 - 2 * strength if flip else 1.0)
            total += v
            flip = big = False
        else:
            flip = big = False  # a filler or unknown word ends the window
    return total


def run(inp):
    out = {"kappa": {}}
    for name, d in inp["kappa"].items():
        a, b = d["a"], d["b"]
        n = len(a)
        po = sum(x == y for x, y in zip(a, b)) / n
        out["kappa"][name] = {"kappa": float(cohen_kappa_score(a, b)), "po": po}
    k = inp["keyword"]
    kw = set(k["list"])
    pred = [int(any(t in kw for t in s.split())) for s in k["texts"]]
    tp = sum(p and t for p, t in zip(pred, k["truth"]))
    fp = sum(p and not t for p, t in zip(pred, k["truth"]))
    fn = sum((not p) and t for p, t in zip(pred, k["truth"]))
    out["keyword"] = {"pred": pred, "tp": tp, "fp": fp, "fn": fn, "precision": tp / (tp + fp), "recall": tp / (tp + fn), "share": sum(pred) / len(pred)}
    L = inp["lexicon"]
    res = []
    for st in L["settings"]:
        sc = [score_text(t, L["lexicon"], set(L["neg"]), set(L["boost_words"]), st["strength"], st["boost"]) for t in L["texts"]]
        right = sum((s > 0 and y == 1) or (s < 0 and y == 0) for s, y in zip(sc, L["labels"]))
        res.append({"scores": sc, "accuracy": 100 * right / len(sc), "zero": 100 * sum(s == 0 for s in sc) / len(sc)})
    out["lexicon"] = res
    return out


if __name__ == "__main__":
    print(json.dumps(run(INPUTS)))
