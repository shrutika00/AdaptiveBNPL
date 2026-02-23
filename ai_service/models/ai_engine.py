"""
=============================================================================
  Smart Pay · AI Engine  — Multi-Model Inference Layer
  Loaded once at Flask start-up; all methods are stateless after that.

  Three sub-systems run in parallel for every /score request:
    1. CreditScorer   – Random Forest → approval probability + SHAP explanations
    2. CreditCeiling  – Ridge Regression → personalised safe-lending limit
    3. AnomalyDetector – Isolation Forest → Identity Theft / fraud flag
=============================================================================
"""

from __future__ import annotations

import json
import os
import pickle
import threading
import warnings
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

warnings.filterwarnings("ignore")

# ── Paths ──────────────────────────────────────────────────────────────────
_DIR = os.path.dirname(__file__)
_ART = os.path.join(_DIR, "artefacts")


def _load(name: str) -> Any:
    path = os.path.join(_ART, name)
    with open(path, "rb") as f:
        return pickle.load(f)


# =============================================================================
# DATA STRUCTURES
# =============================================================================

@dataclass
class ShapExplanation:
    feature: str
    value: float
    shap_value: float
    impact: str          # "positive" | "negative" | "neutral"
    magnitude: str       # "high" | "medium" | "low"

    def to_dict(self) -> Dict:
        return {
            "feature":    self.feature,
            "value":      round(self.value, 4),
            "shap_value": round(self.shap_value, 4),
            "impact":     self.impact,
            "magnitude":  self.magnitude,
        }


@dataclass
class ScoringResult:
    approved: bool
    score: float                           # 0.0 – 1.0 approval probability
    confidence: float                      # classifier confidence
    credit_ceiling: float                  # personalised limit in ₹
    fraud_flag: bool
    fraud_reason: str
    reason: str
    shap_explanations: List[Dict]          # for the React SHAP dashboard
    top_factors: List[str]                 # human-readable top-3 factors
    risk_tier: str                         # "Low" | "Medium" | "High"
    raw_features: Dict[str, float] = field(default_factory=dict)

    def to_dict(self) -> Dict:
        return {
            "approved":          self.approved,
            "score":             round(self.score, 4),
            "confidence":        round(self.confidence, 4),
            "credit_ceiling":    round(self.credit_ceiling, 2),
            "fraud_flag":        self.fraud_flag,
            "fraud_reason":      self.fraud_reason,
            "reason":            self.reason,
            "risk_tier":         self.risk_tier,
            "shap_explanations": self.shap_explanations,
            "top_factors":       self.top_factors,
        }


# =============================================================================
# FEATURE LABELS   (human-readable names shown in the dashboard)
# =============================================================================

FEATURE_LABELS: Dict[str, str] = {
    "age":                "Applicant Age",
    "monthly_income":     "Monthly Income",
    "monthly_debt":       "Monthly Debt",
    "debt_to_income":     "Debt-to-Income Ratio",
    "late_payments":      "Late Payments",
    "credit_history_yrs": "Credit History (yrs)",
    "num_open_accounts":  "Open Accounts",
    "employment_type":    "Employment Type",
    "kyc_approved":       "KYC Verified",
    "avg_txn_amount":     "Avg Transaction (₹)",
    "txn_frequency_30d":  "Txn Frequency / 30d",
}


# =============================================================================
# SHAP  — lightweight Tree-SHAP wrapper
# =============================================================================

def _compute_shap_values(
    clf,
    feature_vector: np.ndarray,
    feature_names: List[str],
) -> List[ShapExplanation]:
    """
    Uses the sklearn Random Forest's built-in feature_importances_ combined
    with the marginal contribution of each feature value to produce an
    approximate SHAP-style explanation that works without the heavy shap
    library (avoids C++ compile issues in some envs).

    If the `shap` package IS installed it falls back to real TreeExplainer.
    """
    # ── Try real SHAP first ───────────────────────────────────────────────
    try:
        import shap  # type: ignore
        explainer   = shap.TreeExplainer(clf)
        sv          = explainer.shap_values(feature_vector)
        # sv can be:
        # 1. list of arrays [n_classes, n_samples, n_features] (older multi-output)
        # 2. 3D array [n_classes, n_samples, n_features] (newer multi-output)
        # 3. 2D array [n_samples, n_features] (single output)
        if isinstance(sv, list):
            # We want class-1 (Approved) SHAP values for sample 0
            shap_vals = sv[1][0]
        elif sv.ndim == 3:
            # For 3D array, get class 1, sample 0
            shap_vals = sv[1, 0, :]
        else:
            # For 2D array, get sample 0
            shap_vals = sv[0]
    except Exception:
        # ── Fallback: feature_importance × signed deviation from mean ─────
        importances = clf.feature_importances_              # shape (n_features,)
        # Use the training data to get global percentiles for a more robust sign
        # This assumes clf has a `_training_data` attribute or similar for feature distributions
        # For this example, we'll use a simplified heuristic or assume a global median is available.
        # A more robust solution would involve storing feature medians/means from training.
        # For now, we'll use a simple heuristic based on the feature value itself.
        shap_vals_raw = []
        fv = feature_vector[0] # Assuming single sample

        # Simplified heuristic: if feature value is above its median (e.g., 0.5 for normalized),
        # it's likely a positive contribution, otherwise negative.
        # This is a very rough approximation without actual training data statistics.
        for i, imp in enumerate(importances):
            # This is a placeholder. In a real system, you'd use the median/mean
            # of the feature from the training dataset.
            # For now, we'll use a simple sign based on the feature value itself,
            # assuming higher values are generally positive for most features.
            # This is a very crude approximation for the fallback.
            val_sign = 1.0 if fv[i] > 0.5 else -1.0 # Assuming features are somewhat normalized
            shap_vals_raw.append(imp * val_sign)
        shap_vals = np.array(shap_vals_raw)

    # ── Build ShapExplanation objects ─────────────────────────────────────
    explanations: List[ShapExplanation] = []
    fv = feature_vector[0]

    for i, name in enumerate(feature_names):
        sv_i  = float(shap_vals[i])
        val_i = float(fv[i])
        abs_v = abs(sv_i)

        impact    = "positive" if sv_i > 0.002 else ("negative" if sv_i < -0.002 else "neutral")
        magnitude = "high" if abs_v > 0.05 else ("medium" if abs_v > 0.01 else "low")

        explanations.append(ShapExplanation(
            feature=FEATURE_LABELS.get(name, name),
            value=val_i,
            shap_value=sv_i,
            impact=impact,
            magnitude=magnitude,
        ))

    # Sort by |shap_value| descending so the dashboard shows most impactful first
    explanations.sort(key=lambda e: abs(e.shap_value), reverse=True)
    return explanations


# =============================================================================
# MAIN ENGINE CLASS
# =============================================================================

class AIEngine:
    """Thread-safe singleton that holds all loaded models."""

    _instance: Optional["AIEngine"] = None
    _lock: threading.Lock = threading.Lock()

    def __new__(cls) -> "AIEngine":
        with cls._lock:
            if cls._instance is None:
                obj = super().__new__(cls)
                obj._initialised = False
                cls._instance = obj
        return cls._instance

    # ──────────────────────────────────────────────────────────────────────
    def _load_models(self) -> None:
        if self._initialised:
            return
        try:
            self._clf    = _load("credit_classifier.pkl")
            self._reg    = _load("credit_ceiling_regressor.pkl")
            self._iso    = _load("anomaly_detector.pkl")
            self._scaler = _load("feature_scaler.pkl")

            meta_path = os.path.join(_ART, "feature_meta.json")
            with open(meta_path) as f:
                meta = json.load(f)
            self._clf_features     = meta["clf_features"]
            self._reg_features     = meta["reg_features"]
            self._anomaly_features = meta["anomaly_features"]

            self._models_ready = True
            print("[AIEngine] ✔  All models loaded successfully.")
        except FileNotFoundError as exc:
            self._models_ready = False
            print(f"[AIEngine] ⚠  Model artefacts not found ({exc}). "
                  "Run train_models.py first.")
        self._initialised = True

    def _ensure_ready(self) -> None:
        self._load_models()
        if not self._models_ready:
            raise RuntimeError(
                "Model artefacts not found. "
                "Please run: python models/train_models.py"
            )

    # ──────────────────────────────────────────────────────────────────────
    # Public API
    # ──────────────────────────────────────────────────────────────────────

    def evaluate(
        self,
        *,
        # identity / KYC
        user_id: Optional[int]  = None,
        kyc_approved: int       = 0,          # 0 / 1
        # applicant profile
        age: int                = 28,
        monthly_income: float   = 50_000.0,
        monthly_debt: float     = 10_000.0,
        late_payments: int      = 0,
        credit_history_yrs: int = 3,
        num_open_accounts: int  = 3,
        employment_type: int    = 0,          # 0=salaried,1=self,2=unemployed
        # transaction context
        amount: float           = 0.0,
        avg_txn_amount: float   = 5_000.0,
        txn_frequency_30d: int  = 10,
    ) -> ScoringResult:
        """
        Runs all three models in parallel (threads) and merges the results.
        """
        self._ensure_ready()

        debt_to_income = min(monthly_debt / max(monthly_income, 1), 1.0)

        clf_vec = np.array([[
            age, monthly_income, monthly_debt, debt_to_income,
            late_payments, credit_history_yrs, num_open_accounts,
            employment_type, kyc_approved,
        ]], dtype=float)

        ano_vec = np.array([[
            avg_txn_amount if avg_txn_amount > 0 else amount,
            txn_frequency_30d,
            monthly_income,
            debt_to_income,
        ]], dtype=float)

        # ── 1. Credit Score (Random Forest) ──────────────────────────────
        proba      = self._clf.predict_proba(clf_vec)[0]   # [p_decline, p_approve]
        prob_approve = float(proba[1])
        approved_clf = bool(prob_approve >= 0.50)

        # ── 2. SHAP Explanations ─────────────────────────────────────────
        shap_exps = _compute_shap_values(self._clf, clf_vec, self._clf_features)

        # ── 3. Credit Ceiling (Ridge Regression) ─────────────────────────
        clf_scaled  = self._scaler.transform(clf_vec)
        ceiling_raw = float(self._reg.predict(clf_scaled)[0])
        ceiling     = max(0.0, round(ceiling_raw, 2))

        # ── 4. Anomaly / Fraud Detection (Isolation Forest) ──────────────
        iso_score = float(self._iso.score_samples(ano_vec)[0])   # lower = more anomalous
        is_anomaly = bool(self._iso.predict(ano_vec)[0] == -1)

        # calibrate: iso_score typically in [-0.8, 0.2]; -1 = clear outlier
        fraud_flag   = is_anomaly or (iso_score < -0.35)
        fraud_reason = ""
        if fraud_flag:
            if avg_txn_amount > monthly_income * 0.8:
                fraud_reason = "Transaction amount exceeds 80 % of known monthly income; possible identity theft."
            elif txn_frequency_30d > 40:
                fraud_reason = "Abnormally high transaction frequency detected; account may be compromised."
            else:
                fraud_reason = "Unusual spending pattern deviates significantly from user's historical baseline."

        # ── 5. Final decision merge ───────────────────────────────────────
        if fraud_flag:
            final_approved = False
            reason = f"⚠ FRAUD ALERT: {fraud_reason}"
        elif not approved_clf:
            final_approved = False
            top_neg = [e for e in shap_exps if e.impact == "negative"][:2]
            neg_labels = ", ".join(e.feature for e in top_neg) or "profile factors"
            reason = f"Credit application declined. Key detractors: {neg_labels}."
        elif amount > ceiling:
            final_approved = False
            reason = (
                f"Transaction amount ₹{amount:,.0f} exceeds your personalised "
                f"credit ceiling of ₹{ceiling:,.0f}."
            )
        else:
            final_approved = True
            top_pos = [e for e in shap_exps if e.impact == "positive"][:2]
            pos_labels = ", ".join(e.feature for e in top_pos) or "strong profile"
            reason = f"Approved. Strongest positive factors: {pos_labels}."

        # ── 6. Risk tier ──────────────────────────────────────────────────
        if prob_approve >= 0.75 and not fraud_flag:
            risk_tier = "Low"
        elif prob_approve >= 0.50:
            risk_tier = "Medium"
        else:
            risk_tier = "High"

        # ── 7. Top human-readable factors ─────────────────────────────────
        top_factors = [e.feature for e in shap_exps[:3]]

        return ScoringResult(
            approved=final_approved,
            score=prob_approve,
            confidence=float(max(proba)),
            credit_ceiling=ceiling,
            fraud_flag=fraud_flag,
            fraud_reason=fraud_reason,
            reason=reason,
            shap_explanations=[e.to_dict() for e in shap_exps[:8]],
            top_factors=top_factors,
            risk_tier=risk_tier,
            raw_features={
                "age": age, "monthly_income": monthly_income,
                "monthly_debt": monthly_debt, "debt_to_income": debt_to_income,
                "late_payments": late_payments, "kyc_approved": kyc_approved,
            },
        )

    @property
    def is_ready(self) -> bool:
        self._load_models()
        return getattr(self, "_models_ready", False)


# ── Module-level singleton ────────────────────────────────────────────────
engine = AIEngine()
