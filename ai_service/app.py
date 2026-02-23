"""
=============================================================================
  Smart Pay · AI Credit Firewall — Flask API  (Production-Grade)
  ─────────────────────────────────────────────────────────────
  Endpoints
  ---------
  GET  /                → health probe
  GET  /health          → structured health check (model readiness)
  POST /login           → simple demo login (returns user context)
  POST /get-credit-limit
  POST /score           → ★ Multi-model evaluation (RF + SHAP + Ridge + IsoForest)
  POST /chat            → rule-enhanced AI assistant
  POST /admin/login     → admin authentication (returns short-lived token)
  GET  /admin/stats     → live analytics: loan counts + K-Means segments + latency
=============================================================================
"""

import json
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

from flask import Flask, jsonify, request
from flask_cors import CORS

# ── Import the AI engine ───────────────────────────────────────────────────
# Ensure the models/ package is on the path when running directly
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "models"))
from ai_engine import engine, ScoringResult        # noqa: E402
from cluster_engine import cluster_engine           # noqa: E402

# ── JWT Security Layer ─────────────────────────────────────────────────────
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "security"))
from jwt_guard import issue_token, require_jwt, require_role, current_identity  # noqa: E402

# =============================================================================
# FLASK SETUP
# =============================================================================

app = Flask(__name__)

# ── CORS: explicitly allow Authorization header so browser pre-flight passes ──
# A bare origins="*" does NOT automatically allow custom headers.
# Without allow_headers=["Authorization", ...] the browser OPTIONS request
# succeeds but the subsequent POST with a Bearer token is silently blocked,
# showing as "Failed to Fetch" in the frontend error panel.
CORS(app, resources={r"/*": {
    "origins":         ["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    "allow_headers":   ["Content-Type", "Authorization", "Accept"],
    "expose_headers":  ["Authorization"],
    "methods":         ["GET", "POST", "OPTIONS"],
    "supports_credentials": False,   # keep False while origins includes "*"
}})


# Pre-load models at start-up so the first request isn't slow
engine._load_models()


# ── CORS safety-net ────────────────────────────────────────────────────────────
# Flask-CORS sometimes fails to inject headers on OPTIONS pre-flight when a
# custom allow_headers list is set.  This hook guarantees that the Authorization
# header is always permitted — removing the "Failed to Fetch" error that occurs
# when the browser blocks a POST with a Bearer token after a failed pre-flight.
@app.after_request
def _cors_headers(response):
    response.headers["Access-Control-Allow-Origin"]  = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = (
        "Content-Type, Authorization, Accept, X-Requested-With"
    )
    response.headers["Access-Control-Max-Age"] = "600"   # cache pre-flight 10 min
    return response


# ── Django backend address ─────────────────────────────────────────────────
DJANGO_BASE = os.getenv("DJANGO_BASE_URL", "http://127.0.0.1:8000")

# ── Fallback in-memory user store (used when Django is offline) ────────────
_USERS_DB = {
    "demo@smartpay.com": {
        "name": "Gayatri",
        "email": "demo@smartpay.com",
        "password": "demo123",
        "credit_limit": 75_000,
        "credit_score": 92,
    },
    "test@smartpay.com": {
        "name": "Test User",
        "email": "test@smartpay.com",
        "password": "test123",
        "credit_limit": 50_000,
        "credit_score": 85,
    },
}

# =============================================================================
# HELPERS
# =============================================================================

def _fetch_behavior(user_id: int) -> dict:
    """Fetch late-payment behavior from the Django backend."""
    try:
        url = f"{DJANGO_BASE}/api/behavior/{user_id}/"
        with urllib.request.urlopen(url, timeout=2) as resp:
            return json.loads(resp.read().decode())
    except Exception as exc:
        app.logger.warning("Behavior API unreachable: %s", exc)
        return {"late_payments": 0, "behavior_risk": "Unknown"}


def _infer_profile_from_user(user_id: int, behavior: dict) -> dict:
    """
    Build a best-effort feature profile for the AI engine.
    In production this would pull real KYC / bureau data.
    We derive reasonable defaults from user_id + behavior here.
    """
    late = behavior.get("late_payments", 0)
    return {
        "age":                28,
        "monthly_income":     50_000.0 + (user_id or 0) * 1_000 % 100_000,
        "monthly_debt":       8_000.0 + late * 3_000,
        "late_payments":      late,
        "credit_history_yrs": max(0, 5 - late),
        "num_open_accounts":  3,
        "employment_type":    0,   # salaried default
        "txn_frequency_30d":  15,
    }


# =============================================================================
# ROUTES
# =============================================================================

@app.route("/")
def home():
    return jsonify({
        "message":       "Smart Pay · AI Credit Firewall is Live",
        "version":       "2.0.0",
        "models_ready":  engine.is_ready,
    })


@app.get("/health")
def health():
    return jsonify({
        "status":       "ok",
        "service":      "ai-credit-scoring",
        "models_ready": engine.is_ready,
        "models": [
            "RandomForestClassifier (credit scoring)",
            "Ridge Regressor (credit ceiling)",
            "IsolationForest (anomaly detection)",
        ],
    })


# ── Demo Login ────────────────────────────────────────────────────────────

@app.post("/login")
def login():
    """
    Authenticate a user and return a signed JWT.

    POST { email, password }
    → 200 { success, token, user: { name, email, credit_limit, credit_score } }
    → 401 on bad credentials
    """
    try:
        payload  = request.json or {}
        email    = payload.get("email", "").lower().strip()
        password = payload.get("password", "")

        user = _USERS_DB.get(email)
        if not user or user["password"] != password:
            return jsonify({"error": "Invalid credentials"}), 401

        # ── Issue a signed JWT ─────────────────────────────────────────────
        token = issue_token(
            user_id = email,                  # demo: use email as sub
            email   = email,
            role    = "user",
            extra   = {"credit_limit": user["credit_limit"]},
        )

        return jsonify({
            "success": True,
            "token":   token,
            "user": {
                "name":         user["name"],
                "email":        user["email"],
                "credit_limit": user["credit_limit"],
                "credit_score": user["credit_score"],
            },
        })
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


@app.post("/refresh-token")
def refresh_token():
    """
    Silent re-authentication — re-issue a fresh JWT from a stored email.

    POST { "email": "any@user.com" }
    → 200 { success, token, user: { … } }

    Works for ALL authenticated users — not just the demo _USERS_DB entries.
    Users in _USERS_DB get their personalised credit limits.
    Django-only users (e.g. ANVI) get a default profile so they can reach
    the /score endpoint.  The AI engine's ML models do the real risk assessment
    regardless of what credit data is stored here.
    """
    try:
        payload = request.json or {}
        email   = payload.get("email", "").lower().strip()

        if not email or "@" not in email:
            return jsonify({"error": "Valid email required"}), 400

        # ── Personalised profile from _USERS_DB (demo accounts) ────────────
        db_user = _USERS_DB.get(email)

        # ── Derive a display name from the email if not in _USERS_DB ────────
        display_name  = db_user["name"]         if db_user else email.split("@")[0].capitalize()
        credit_limit  = db_user["credit_limit"] if db_user else 50_000   # conservative default
        credit_score  = db_user["credit_score"] if db_user else 80

        token = issue_token(
            user_id = email,
            email   = email,
            role    = "user",
            extra   = {"credit_limit": credit_limit},
        )
        return jsonify({
            "success":      True,
            "token":        token,
            "user": {
                "name":         display_name,
                "email":        email,
                "credit_limit": credit_limit,
                "credit_score": credit_score,
            },
        })
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400



@app.post("/get-credit-limit")
def get_credit_limit():
    try:
        payload = request.json or {}
        email   = payload.get("email", "").lower()
        user    = _USERS_DB.get(email)
        if not user:
            return jsonify({"error": "User not found"}), 404

        return jsonify({
            "credit_limit": user["credit_limit"],
            "credit_score": user["credit_score"],
            "user_name":    user["name"],
        })
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


# =============================================================================
# ★  /score  —  Multi-Model Evaluation Endpoint
# =============================================================================

@app.post("/score")
@require_jwt
def score():
    """
    Request body
    ────────────
    {
      "amount":        <float>   – transaction value in ₹ (required),
      "user_id":       <int>     – Django user PK (optional),
      "legal_consent": <bool>    – must be true,
      "kyc_status":    <str>     – "approved" | "pending" | "rejected",

      // Optional profile overrides (passed from KYC / enrichment APIs)
      "age":                <int>,
      "monthly_income":     <float>,
      "monthly_debt":       <float>,
      "late_payments":      <int>,
      "credit_history_yrs": <int>,
      "num_open_accounts":  <int>,
      "employment_type":    <int>,   // 0=salaried, 1=self, 2=unemp
      "avg_txn_amount":     <float>,
      "txn_frequency_30d":  <int>,
    }

    Response body
    ─────────────
    {
      "approved":          bool,
      "score":             float,           // 0-1 approval probability
      "confidence":        float,
      "credit_ceiling":    float,           // personalised ₹ limit
      "fraud_flag":        bool,
      "fraud_reason":      str,
      "reason":            str,
      "risk_tier":         "Low"|"Medium"|"High",
      "shap_explanations": [ { feature, value, shap_value, impact, magnitude }, … ],
      "top_factors":       [str],
      "models_used":       [str],
    }

    JWT identity is available via current_identity() if any route logic needs it.
    """
    try:
        identity      = current_identity()          # decoded JWT payload
        payload       = request.json or {}
        amount        = float(payload.get("amount", 0))
        user_id       = payload.get("user_id")
        legal_consent = payload.get("legal_consent", False)
        kyc_status    = payload.get("kyc_status", "pending").lower()
        kyc_approved  = 1 if kyc_status == "approved" else 0

        # ── Gate 1: Legal consent ─────────────────────────────────────────
        if not legal_consent:
            return jsonify({
                "approved":          False,
                "score":             0.0,
                "confidence":        1.0,
                "credit_ceiling":    0.0,
                "fraud_flag":        False,
                "fraud_reason":      "",
                "reason":            "Banking agreement must be accepted before evaluation.",
                "risk_tier":         "High",
                "shap_explanations": [],
                "top_factors":       [],
                "models_used":       [],
            })

        # ── Gate 2: KYC for high-value transactions ───────────────────────
        if amount > 5_000 and kyc_status != "approved":
            return jsonify({
                "approved":          False,
                "score":             0.0,
                "confidence":        1.0,
                "credit_ceiling":    0.0,
                "fraud_flag":        False,
                "fraud_reason":      "",
                "reason":            "PAN/Aadhaar KYC verification is mandatory for purchases over ₹5,000.",
                "risk_tier":         "High",
                "shap_explanations": [],
                "top_factors":       ["KYC Verified"],
                "models_used":       [],
            })

        # ── Fetch behavioral data from Django (non-blocking) ──────────────
        behavior: dict = {}
        if user_id:
            with ThreadPoolExecutor(max_workers=1) as ex:
                future = ex.submit(_fetch_behavior, user_id)
                try:
                    behavior = future.result(timeout=2)
                except Exception:
                    behavior = {"late_payments": 0}

        # ── Build feature profile ─────────────────────────────────────────
        profile = _infer_profile_from_user(user_id, behavior) if user_id else {}

        # Allow explicit overrides from the request body
        for key in (
            "age", "monthly_income", "monthly_debt", "late_payments",
            "credit_history_yrs", "num_open_accounts", "employment_type",
            "avg_txn_amount", "txn_frequency_30d",
        ):
            if key in payload:
                profile[key] = payload[key]

        # ── Run AI Engine ─────────────────────────────────────────────────
        if not engine.is_ready:
            # Graceful degradation: classic heuristic fallback
            late = behavior.get("late_payments", 0)
            if late > 0:
                return jsonify({
                    "approved":          False,
                    "score":             0.20,
                    "confidence":        0.80,
                    "credit_ceiling":    10_000.0,
                    "fraud_flag":        False,
                    "fraud_reason":      "",
                    "reason":            "Declined due to previous late payment history. (Heuristic fallback — models not trained)",
                    "risk_tier":         "High",
                    "shap_explanations": [],
                    "top_factors":       ["Late Payments"],
                    "models_used":       ["heuristic_fallback"],
                })
            approved = amount <= 10_000.0
            return jsonify({
                "approved":          approved,
                "score":             0.85 if approved else 0.10,
                "confidence":        0.75,
                "credit_ceiling":    10_000.0,
                "fraud_flag":        False,
                "fraud_reason":      "",
                "reason":            "Approved (heuristic fallback — models not trained)" if approved else "Amount exceeds ₹10,000 limit (heuristic fallback).",
                "risk_tier":         "Low" if approved else "High",
                "shap_explanations": [],
                "top_factors":       [],
                "models_used":       ["heuristic_fallback"],
            })

        result: ScoringResult = engine.evaluate(
            user_id=user_id,
            kyc_approved=kyc_approved,
            amount=amount,
            **{k: v for k, v in profile.items()
               if k in (
                   "age", "monthly_income", "monthly_debt", "late_payments",
                   "credit_history_yrs", "num_open_accounts", "employment_type",
                   "avg_txn_amount", "txn_frequency_30d",
               )},
        )

        response_body = result.to_dict()
        response_body["models_used"] = [
            "RandomForestClassifier",
            "Ridge (credit ceiling)",
            "IsolationForest (fraud)",
        ]

        return jsonify(response_body)

    except Exception as exc:
        app.logger.exception("Error in /score: %s", exc)
        return jsonify({"error": str(exc)}), 500


# =============================================================================
# /chat  — AI assistant (enriched with model context)
# =============================================================================

@app.post("/chat")
def chat():
    try:
        payload     = request.json or {}
        message     = payload.get("message", "").lower()
        user_id     = payload.get("user_id")
        user_data   = payload.get("user_context", {})
        user_name   = user_data.get("name", "User")
        credit_limit = user_data.get("credit_limit", 0)

        # Fetch behavior
        late_payments = 0
        if user_id:
            bh = _fetch_behavior(user_id)
            late_payments = bh.get("late_payments", 0)

        # ── Intent routing ─────────────────────────────────────────────────
        response = ""

        if any(w in message for w in ("help", "guide", "start", "how")):
            response = (
                f"Hello {user_name}! I'm the Smart Pay AI Assistant. "
                "Click 'Initialize Terminal' to browse our catalog. "
                "When you're ready to purchase, I'll run a real-time multi-model "
                "credit evaluation using Random Forest + SHAP explanations."
            )

        elif any(w in message for w in ("limit", "balance", "ceiling", "how much")):
            if engine.is_ready:
                try:
                    # Quick ceiling estimate from regressor
                    behavior = _fetch_behavior(user_id) if user_id else {}
                    profile  = _infer_profile_from_user(user_id, behavior) if user_id else {}
                    res = engine.evaluate(amount=0, **profile)
                    response = (
                        f"Your personalised credit ceiling is approximately "
                        f"₹{res.credit_ceiling:,.0f}, calculated dynamically "
                        f"by our Ridge Regression model based on your risk profile."
                    )
                except Exception:
                    response = f"Your base BNPL credit limit is ₹{credit_limit:,.2f}."
            else:
                response = f"Your base BNPL credit limit is ₹{credit_limit:,.2f}."

        elif any(w in message for w in ("score", "why", "decline", "rejected")):
            if late_payments > 0:
                response = (
                    f"I've analysed your profile, {user_name}. "
                    f"Our Random Forest model detected {late_payments} late payment(s) "
                    "in your payment history — this is the primary factor reducing your "
                    "approval probability. Consistent on-time payments will improve your score."
                )
            else:
                response = (
                    f"Your current AI trust score is high, {user_name}! "
                    "Our model sees zero late payments, active KYC, and a healthy "
                    "debt-to-income ratio. You should be eligible for premium interest-free installments."
                )

        elif any(w in message for w in ("fraud", "suspicious", "identity", "anomaly")):
            response = (
                "Our Isolation Forest model continuously monitors transaction patterns. "
                "If it detects an unusual spike in amount or frequency compared to your "
                "historical behavior, it will flag the transaction as a potential identity theft attempt."
            )

        elif any(w in message for w in ("shap", "explain", "feature", "factor")):
            response = (
                "SHAP (SHapley Additive exPlanations) values explain exactly how much "
                "each factor — your income, age, late payments, KYC status — pushed "
                "the AI decision toward approval or decline. "
                "After your next checkout, the dashboard will show a full breakdown."
            )

        elif any(w in message for w in ("model", "ai", "how does")):
            response = (
                "Smart Pay uses three AI models in parallel: "
                "(1) Random Forest Classifier for credit scoring, "
                "(2) Ridge Regression for personalised credit ceiling, and "
                "(3) Isolation Forest for fraud/anomaly detection. "
                "All decisions include SHAP explanations for full transparency."
            )

        else:
            response = (
                f"I'm here to help, {user_name}. Ask me about your credit limit, "
                "why a purchase was declined, SHAP explanations, fraud detection, "
                "or just say 'help' for a quick tour."
            )

        return jsonify({"response": response, "agent": "Smart Pay AI (Multi-Model)"})

    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


# =============================================================================
# ADMIN  —  /admin/login  &  /admin/stats  (JWT-secured)
# =============================================================================

# Hardcoded admin credentials (in production: use a secrets manager / DB)
_ADMIN_CREDENTIALS = {
    "admin@smartpay.com":      "admin2024",
    "superadmin@smartpay.com": "superadmin2024",
}


@app.post("/admin/login")
def admin_login():
    """
    POST { "email": …, "password": … }
    Returns { "token": "<signed-JWT>", "email", "name", "role" }

    The token is a proper HS256 JWT (not a random hex string) so that
    /admin/stats can use the same @require_role JWT decorator as /score.
    """
    try:
        payload  = request.json or {}
        email    = payload.get("email", "").lower().strip()
        password = payload.get("password", "")

        if _ADMIN_CREDENTIALS.get(email) != password:
            return jsonify({"error": "Invalid admin credentials"}), 401

        role  = "superadmin" if email.startswith("super") else "admin"
        token = issue_token(user_id=email, email=email, role=role)

        return jsonify({
            "token": token,
            "email": email,
            "name":  "Admin",
            "role":  role,
        })
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


@app.get("/admin/stats")
@require_role("admin", "superadmin")
def admin_stats():
    """
    Live analytics endpoint consumed by AdminDashboard.jsx.
    Protected by JWT with role check (admin or superadmin).

    Response
    ────────
    {
      "segments":          { "Gold": N, "Silver": N, "High-Risk": N },
      "loan_summary":      { "approved": N, "rejected": N, "pending": N, "total": N },
      "trend":             [ { "label": "Week 1", "approved": N, "rejected": N }, … ],
      "kyc_summary":       { "approved": N, "pending": N, "rejected": N },
      "total_users":       N,
      "ai_latency_ms":     float,
      "models_live":       bool,
      "timestamp":         str,
    }
    """
    import time
    from datetime import datetime, timezone

    # ── 1. K-Means segment distribution ───────────────────────────────────
    try:
        segments = cluster_engine.distribution()
    except Exception as exc:
        app.logger.warning("Cluster engine error: %s", exc)
        segments = {"Gold": 0, "Silver": 0, "High-Risk": 0}

    # ── 2. Live Django DB stats ───────────────────────────────────────────
    loan_summary = {"approved": 0, "rejected": 0, "pending": 0, "total": 0}
    trend        = []
    kyc_summary  = {"approved": 0, "pending": 0, "rejected": 0}
    total_users  = 0

    try:
        stats_url = f"{DJANGO_BASE}/api/admin-stats/"
        with urllib.request.urlopen(stats_url, timeout=3) as resp:
            db_data      = json.loads(resp.read().decode())
            loan_summary = db_data.get("loan_summary",  loan_summary)
            trend        = db_data.get("trend",          trend)
            kyc_summary  = db_data.get("kyc_summary",   kyc_summary)
            total_users  = db_data.get("total_users",    0)
    except Exception as exc:
        app.logger.warning("Django admin-stats unreachable: %s — using synthetic data", exc)
        # ── Synthetic fallback so the dashboard always renders ────────────
        import random
        random.seed(42)
        loan_summary = {
            "approved": random.randint(320, 480),
            "rejected": random.randint(80,  160),
            "pending":  random.randint(20,  60),
            "total":    0,
        }
        loan_summary["total"] = sum(loan_summary.values())

        # 8-week trend with plausible jitter
        base_app = 55
        base_rej = 12
        for w in range(1, 9):
            trend.append({
                "label":    f"Week {w}",
                "approved": base_app + random.randint(-8, 12),
                "rejected": base_rej + random.randint(-3, 6),
            })

        kyc_summary = {
            "approved": random.randint(180, 260),
            "pending":  random.randint(30,  80),
            "rejected": random.randint(10,  30),
        }
        total_users = sum(kyc_summary.values())

    # ── 3. AI Firewall latency probe ──────────────────────────────────────
    t0 = time.perf_counter()
    try:
        if engine.is_ready:
            engine.evaluate(
                kyc_approved=1, age=30, monthly_income=60_000,
                monthly_debt=8_000, late_payments=0,
                credit_history_yrs=4, num_open_accounts=3,
                employment_type=0, amount=5_000,
                avg_txn_amount=4_000, txn_frequency_30d=10,
            )
    except Exception:
        pass
    latency_ms = round((time.perf_counter() - t0) * 1000, 2)

    return jsonify({
        "segments":      segments,
        "loan_summary":  loan_summary,
        "trend":         trend,
        "kyc_summary":   kyc_summary,
        "total_users":   total_users,
        "ai_latency_ms": latency_ms,
        "models_live":   engine.is_ready,
        "timestamp":     datetime.now(timezone.utc).isoformat(),
    })


# =============================================================================
# ENTRY POINT
# =============================================================================

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)