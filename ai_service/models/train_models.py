"""
=============================================================================
  Smart Pay · AI Credit Firewall — Model Training Script
  Run once to generate the persisted model artefacts.

  python train_models.py

  Saves to ./artefacts/:
    credit_classifier.pkl       – Random Forest credit-scoring classifier
    credit_ceiling_regressor.pkl – Ridge regression for personalised ceiling
    anomaly_detector.pkl        – Isolation Forest fraud / anomaly detector
    feature_scaler.pkl          – StandardScaler shared by ceiling & anomaly
=============================================================================
"""

import os
import pickle
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, mean_absolute_error

# ── reproducibility ────────────────────────────────────────────────────────
np.random.seed(42)
N_SAMPLES = 8_000          # synthetic training records

# ── output directory ───────────────────────────────────────────────────────
ARTEFACTS_DIR = os.path.join(os.path.dirname(__file__), "artefacts")
os.makedirs(ARTEFACTS_DIR, exist_ok=True)

# =============================================================================
# 1.  SYNTHETIC FINANCIAL DATASET
# =============================================================================

def generate_dataset(n: int = N_SAMPLES) -> pd.DataFrame:
    """
    Feature space mirrors what the Flask /score endpoint receives + what the
    Django behaviour API exposes.

    Features
    --------
    age                 : 18–70
    monthly_income      : ₹10k – ₹300k
    monthly_debt        : 0 – 80 % of income
    debt_to_income      : derived  (monthly_debt / monthly_income)
    late_payments       : 0–5
    credit_history_yrs  : 0–20
    num_open_accounts   : 1–12
    employment_type     : 0 = salaried, 1 = self-employed, 2 = unemployed
    kyc_approved        : 0 / 1
    avg_txn_amount      : typical transaction size, ₹500 – ₹80k
    txn_frequency_30d   : number of transactions in last 30 days, 1–60
    """
    age                = np.random.randint(18, 71, n)
    monthly_income     = np.random.randint(10_000, 300_001, n).astype(float)
    monthly_debt       = monthly_income * np.random.uniform(0.0, 0.80, n)
    debt_to_income     = monthly_debt / monthly_income
    late_payments      = np.random.randint(0, 6, n)
    credit_history_yrs = np.random.randint(0, 21, n)
    num_open_accounts  = np.random.randint(1, 13, n)
    employment_type    = np.random.choice([0, 1, 2], n, p=[0.60, 0.30, 0.10])
    kyc_approved       = np.random.choice([0, 1], n, p=[0.25, 0.75])
    avg_txn_amount     = np.random.randint(500, 80_001, n).astype(float)
    txn_frequency_30d  = np.random.randint(1, 61, n)

    # ── Credit-approval label (heuristic ground-truth) ────────────────────
    score = (
          (age >= 21).astype(int) * 10
        + (monthly_income >= 25_000).astype(int) * 25
        + (debt_to_income < 0.40).astype(int) * 20
        + (late_payments == 0).astype(int) * 30
        + (credit_history_yrs >= 2).astype(int) * 10
        + (kyc_approved == 1).astype(int) * 15
        + (employment_type == 0).astype(int) * 10
        - late_payments * 8
        - (debt_to_income > 0.60).astype(int) * 15
    )
    noise      = np.random.randint(-5, 6, n)
    approved   = ((score + noise) >= 55).astype(int)   # 0 = declined, 1 = approved

    # ── Safe credit ceiling (₹) ────────────────────────────────────────────
    ceiling = (
          monthly_income * 0.30
        - monthly_debt  * 0.50
        + credit_history_yrs * 1_500
        - late_payments * 5_000
        + kyc_approved  * 10_000
        + (employment_type == 0) * 8_000
        + np.random.normal(0, 3_000, n)      # realistic noise
    ).clip(0, 200_000)

    df = pd.DataFrame({
        "age":                age,
        "monthly_income":     monthly_income,
        "monthly_debt":       monthly_debt,
        "debt_to_income":     debt_to_income,
        "late_payments":      late_payments,
        "credit_history_yrs": credit_history_yrs,
        "num_open_accounts":  num_open_accounts,
        "employment_type":    employment_type,
        "kyc_approved":       kyc_approved,
        "avg_txn_amount":     avg_txn_amount,
        "txn_frequency_30d":  txn_frequency_30d,
        "approved":           approved,
        "credit_ceiling":     ceiling,
    })
    return df


# =============================================================================
# 2.  FEATURE COLUMNS
# =============================================================================

CLF_FEATURES = [
    "age", "monthly_income", "monthly_debt", "debt_to_income",
    "late_payments", "credit_history_yrs", "num_open_accounts",
    "employment_type", "kyc_approved",
]

REG_FEATURES = CLF_FEATURES   # same feature space for the regressor

ANOMALY_FEATURES = [
    "avg_txn_amount", "txn_frequency_30d",
    "monthly_income", "debt_to_income",
]


# =============================================================================
# 3.  TRAIN — Random Forest Classifier (credit scoring)
# =============================================================================

def train_classifier(df: pd.DataFrame) -> RandomForestClassifier:
    print("\n[1/3]  Training Random Forest Classifier …")
    X = df[CLF_FEATURES]
    y = df["approved"]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42)

    clf = RandomForestClassifier(
        n_estimators=200,
        max_depth=12,
        min_samples_leaf=5,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)
    print(classification_report(y_test, y_pred, target_names=["Declined", "Approved"]))
    return clf


# =============================================================================
# 4.  TRAIN — Ridge Regression (personalised credit ceiling)
# =============================================================================

def train_regressor(df: pd.DataFrame, scaler: StandardScaler) -> Ridge:
    print("\n[2/3]  Training Ridge Regressor (credit ceiling) …")
    X = df[REG_FEATURES]
    y = df["credit_ceiling"]

    X_scaled = scaler.fit_transform(X)
    X_train, X_test, y_train, y_test = train_test_split(
        X_scaled, y, test_size=0.20, random_state=42
    )

    reg = Ridge(alpha=10.0)
    reg.fit(X_train, y_train)

    y_pred = reg.predict(X_test)
    mae = mean_absolute_error(y_test, y_pred)
    print(f"  MAE on test set: ₹{mae:,.0f}")
    return reg


# =============================================================================
# 5.  TRAIN — Isolation Forest (anomaly / fraud detection)
# =============================================================================

def train_anomaly_detector(df: pd.DataFrame) -> IsolationForest:
    print("\n[3/3]  Training Isolation Forest (anomaly detector) …")
    # Train only on *approved* users — normal behaviour baseline
    normal_df = df[df["approved"] == 1][ANOMALY_FEATURES]

    iso = IsolationForest(
        n_estimators=200,
        contamination=0.05,     # expect ≈ 5 % anomalies in production
        random_state=42,
        n_jobs=-1,
    )
    iso.fit(normal_df)
    print(f"  Trained on {len(normal_df):,} normal-user samples.")
    return iso


# =============================================================================
# 6.  PERSIST ARTEFACTS
# =============================================================================

def save(obj, name: str) -> None:
    path = os.path.join(ARTEFACTS_DIR, name)
    with open(path, "wb") as f:
        pickle.dump(obj, f)
    print(f"  ✔  Saved → {path}")


# =============================================================================
# 7.  ENTRY POINT
# =============================================================================

if __name__ == "__main__":
    print("=" * 60)
    print("  Smart Pay · Multi-Model Training Pipeline")
    print("=" * 60)

    df = generate_dataset()
    print(f"\n  Dataset generated: {len(df):,} rows  |  "
          f"Approval rate: {df['approved'].mean():.1%}")

    # shared scaler — fitted during regressor training
    scaler = StandardScaler()

    clf = train_classifier(df)
    reg = train_regressor(df, scaler)
    iso = train_anomaly_detector(df)

    print("\nSaving artefacts …")
    save(clf,    "credit_classifier.pkl")
    save(reg,    "credit_ceiling_regressor.pkl")
    save(iso,    "anomaly_detector.pkl")
    save(scaler, "feature_scaler.pkl")

    # also persist feature column lists so the engine can use them
    import json
    meta = {
        "clf_features":     CLF_FEATURES,
        "reg_features":     REG_FEATURES,
        "anomaly_features": ANOMALY_FEATURES,
    }
    meta_path = os.path.join(ARTEFACTS_DIR, "feature_meta.json")
    with open(meta_path, "w") as f:
        json.dump(meta, f, indent=2)
    print(f"  ✔  Saved → {meta_path}")

    print("\n  All artefacts ready. Run `app.py` to start the API.\n")
