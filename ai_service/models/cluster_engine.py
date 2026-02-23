"""
=============================================================================
  Smart Pay · Cluster Engine — K-Means User Segmentation
  ─────────────────────────────────────────────────────────────────────────
  Segments every user into one of three tiers:

    Cluster 0  →  Gold       (High income, high credit score, 0 late payments)
    Cluster 1  →  Silver     (Standard profile, moderate risk)
    Cluster 2  →  High-Risk  (Low income / low score / multiple late payments)

  The cluster↔label mapping is resolved after training by ranking clusters
  on a composite score so the labels are deterministic regardless of the
  random KMeans seed.

  Public API
  ──────────
    cluster_engine.segment_user(income, credit_score, late_payments)
        → { "segment": "Gold"|"Silver"|"High-Risk",
            "cluster_id": int,
            "segment_scores": { "Gold": float, "Silver": float, "High-Risk": float } }

    cluster_engine.segment_users(user_list)
        → list of the above dicts, same length as user_list

    cluster_engine.distribution()
        → { "Gold": int, "Silver": int, "High-Risk": int }   (from a synthetic snapshot)
=============================================================================
"""

from __future__ import annotations

import json
import os
import pickle
import threading
from typing import Any, Dict, List, Optional

import numpy as np

# ── Paths ──────────────────────────────────────────────────────────────────
_DIR = os.path.dirname(__file__)
_ART = os.path.join(_DIR, "artefacts")

_PKL_KMEANS  = os.path.join(_ART, "kmeans_segmenter.pkl")
_PKL_SCALER  = os.path.join(_ART, "kmeans_scaler.pkl")
_JSON_MAP    = os.path.join(_ART, "kmeans_label_map.json")

# ── Segment palette (used by the React dashboard) ──────────────────────────
SEGMENT_COLORS = {
    "Gold":      "#f59e0b",   # amber-400
    "Silver":    "#6366f1",   # indigo-400
    "High-Risk": "#f43f5e",   # rose-500
}

N_CLUSTERS = 3
SEGMENT_LABELS = ["Gold", "Silver", "High-Risk"]


# =============================================================================
# TRAINING  (called once; re-uses existing artefacts if present)
# =============================================================================

def _train_kmeans() -> None:
    """Train K-Means on synthetic financial data and persist artefacts."""
    from sklearn.cluster import KMeans
    from sklearn.preprocessing import StandardScaler

    np.random.seed(42)
    n = 5_000

    # Synthetic 3-modal population
    # Gold profile
    income_g       = np.random.normal(120_000, 20_000, n // 3)
    credit_score_g = np.random.normal(85, 5, n // 3).clip(60, 100)
    late_g         = np.random.choice([0, 1], n // 3, p=[0.95, 0.05])

    # Silver profile
    income_s       = np.random.normal(55_000, 15_000, n // 3)
    credit_score_s = np.random.normal(68, 8, n // 3).clip(40, 90)
    late_s         = np.random.choice([0, 1, 2], n // 3, p=[0.70, 0.20, 0.10])

    # High-Risk profile
    income_r       = np.random.normal(22_000, 8_000, n // 3)
    credit_score_r = np.random.normal(48, 10, n // 3).clip(20, 70)
    late_r         = np.random.choice([1, 2, 3, 4], n // 3, p=[0.30, 0.35, 0.25, 0.10])

    X = np.column_stack([
        np.concatenate([income_g,       income_s,       income_r]),
        np.concatenate([credit_score_g, credit_score_s, credit_score_r]),
        np.concatenate([late_g,         late_s,         late_r]),
    ])

    scaler = StandardScaler()
    X_sc   = scaler.fit_transform(X)

    km = KMeans(n_clusters=N_CLUSTERS, random_state=42, n_init=20, max_iter=500)
    km.fit(X_sc)

    # ── Determine Gold / Silver / High-Risk ordering ───────────────────────
    # Score each centroid: high income & credit_score are good; late payments bad
    # We work in ORIGINAL (unscaled) space by inverse-transforming centroids
    centres_orig = scaler.inverse_transform(km.cluster_centers_)
    # composite = income/1000 + credit_score − late_payments*15
    composite = (
          centres_orig[:, 0] / 1_000
        + centres_orig[:, 1]
        - centres_orig[:, 2] * 15
    )
    # rank descending: best cluster → Gold, middle → Silver, worst → High-Risk
    rank_order = np.argsort(composite)[::-1]   # [best_cluster_id, mid, worst]
    label_map  = {int(rank_order[i]): SEGMENT_LABELS[i] for i in range(N_CLUSTERS)}

    os.makedirs(_ART, exist_ok=True)
    with open(_PKL_KMEANS, "wb")  as f: pickle.dump(km, f)
    with open(_PKL_SCALER, "wb")  as f: pickle.dump(scaler, f)
    with open(_JSON_MAP,   "w")   as f: json.dump(label_map, f)

    print("[ClusterEngine] ✔  K-Means trained and saved.")
    print(f"    Label map  : {label_map}")
    print(f"    Centroids  : {centres_orig.round(1)}")


# =============================================================================
# ENGINE SINGLETON
# =============================================================================

class _ClusterEngine:
    """Thread-safe lazy singleton wrapping the K-Means model."""

    _lock = threading.Lock()

    def __init__(self) -> None:
        self._ready     = False
        self._km        = None
        self._scaler    = None
        self._label_map: Dict[int, str] = {}

    # ── Loader ───────────────────────────────────────────────────────────────
    def _load(self) -> None:
        with self._lock:
            if self._ready:
                return
            if not os.path.exists(_PKL_KMEANS):
                print("[ClusterEngine] Artefacts not found — training now …")
                _train_kmeans()

            with open(_PKL_KMEANS, "rb") as f: self._km     = pickle.load(f)
            with open(_PKL_SCALER, "rb") as f: self._scaler = pickle.load(f)
            with open(_JSON_MAP,   "r")  as f:
                raw = json.load(f)
                self._label_map = {int(k): v for k, v in raw.items()}

            self._ready = True
            print("[ClusterEngine] ✔  K-Means model loaded.")

    # ── Core inference ────────────────────────────────────────────────────────
    def segment_user(
        self,
        income: float,
        credit_score: float,
        late_payments: int,
    ) -> Dict[str, Any]:
        """Return segment label and soft distances for a single user."""
        self._load()

        vec    = np.array([[income, credit_score, late_payments]], dtype=float)
        vec_sc = self._scaler.transform(vec)

        cluster_id = int(self._km.predict(vec_sc)[0])
        label      = self._label_map.get(cluster_id, "Silver")

        # Soft probabilities via inverse squared distance to each centroid
        dists      = np.linalg.norm(self._km.cluster_centers_ - vec_sc[0], axis=1)
        inv        = 1.0 / (dists + 1e-9)
        probs      = inv / inv.sum()

        segment_scores = {
            self._label_map.get(i, SEGMENT_LABELS[i]): round(float(probs[i]), 4)
            for i in range(N_CLUSTERS)
        }

        return {
            "segment":        label,
            "cluster_id":     cluster_id,
            "segment_scores": segment_scores,
        }

    def segment_users(
        self,
        users: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """
        Batch segment.
        Each item in `users` must have: income, credit_score, late_payments.
        """
        self._load()
        results = []
        for u in users:
            results.append(self.segment_user(
                income        = float(u.get("income",        50_000)),
                credit_score  = float(u.get("credit_score",  65)),
                late_payments = int(u.get("late_payments",   0)),
            ))
        return results

    def distribution(self, users: Optional[List[Dict]] = None) -> Dict[str, int]:
        """
        Return { "Gold": N, "Silver": N, "High-Risk": N }.

        If `users` is provided, segment them; otherwise generate a
        synthetic representative snapshot for the dashboard.
        """
        self._load()

        if users:
            results = self.segment_users(users)
        else:
            # synthesise 200 representative users for a live-looking demo
            np.random.seed(int.from_bytes(os.urandom(2), "little") % 2**32)
            n = 200
            sample = [
                {
                    "income":        float(np.random.choice(
                                        [np.random.normal(120_000, 20_000),
                                         np.random.normal(55_000, 15_000),
                                         np.random.normal(22_000, 8_000)])),
                    "credit_score":  float(np.clip(np.random.normal(68, 18), 20, 100)),
                    "late_payments": int(np.random.choice([0, 1, 2, 3], p=[0.55, 0.25, 0.12, 0.08])),
                }
                for _ in range(n)
            ]
            results = self.segment_users(sample)

        counts: Dict[str, int] = {"Gold": 0, "Silver": 0, "High-Risk": 0}
        for r in results:
            seg = r["segment"]
            if seg in counts:
                counts[seg] += 1
        return counts

    @property
    def is_ready(self) -> bool:
        return self._ready


# ── Module-level singleton ─────────────────────────────────────────────────
cluster_engine = _ClusterEngine()


# ── Standalone train entry-point ───────────────────────────────────────────
if __name__ == "__main__":
    _train_kmeans()
    print("\nSmoke test:")
    r = cluster_engine.segment_user(income=130_000, credit_score=90, late_payments=0)
    print(f"  High-income user → {r['segment']}")
    r = cluster_engine.segment_user(income=18_000, credit_score=42, late_payments=3)
    print(f"  Risky user       → {r['segment']}")
    print(f"  Distribution     : {cluster_engine.distribution()}")
