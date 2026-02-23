"""
=============================================================================
  Smart Pay · JWT Security Guard
  ─────────────────────────────────────────────────────────────────────────
  Central place for all JWT operations in the Flask AI service.

  Usage
  ─────
  from security.jwt_guard import issue_token, require_jwt, current_identity

  @app.post("/login")
  def login():
      ...
      token = issue_token(user_id=u["id"], email=u["email"], role="user")
      return jsonify({"token": token})

  @app.post("/score")
  @require_jwt                    # ← JWT gate; returns 401 if invalid/missing
  def score():
      identity = current_identity()   # {"sub": ..., "email": ..., "role": ...}
      ...

  Tokens
  ──────
  Payload:  { sub, email, role, iat, exp }
  Algorithm: HS256
  TTL:       8 hours  (configurable via JWT_TTL_HOURS env var)
  Secret:    JWT_SECRET env var  →  fallback to a dev-only hardcoded value
=============================================================================
"""

from __future__ import annotations

import os
import functools
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import jwt
from flask import g, jsonify, request

# ── Secret & Config ────────────────────────────────────────────────────────
_SECRET = os.getenv(
    "JWT_SECRET",
    "smartpay-dev-secret-change-in-production-2024!",   # NEVER use in prod
)
_ALGORITHM  = "HS256"
_TTL_HOURS  = int(os.getenv("JWT_TTL_HOURS", "8"))


# =============================================================================
# ISSUE TOKEN
# =============================================================================

def issue_token(
    *,
    user_id:  Any,
    email:    str,
    role:     str = "user",
    extra:    Optional[Dict] = None,
) -> str:
    """
    Create and sign a JWT for the given identity.

    Returns the compact Base64URL string ready to send to the client.
    """
    now = datetime.now(timezone.utc)
    payload: Dict[str, Any] = {
        "sub":   str(user_id),
        "email": email,
        "role":  role,
        "iat":   now,
        "exp":   now + timedelta(hours=_TTL_HOURS),
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, _SECRET, algorithm=_ALGORITHM)


# =============================================================================
# VERIFY TOKEN
# =============================================================================

def verify_token(token: str) -> Dict[str, Any]:
    """
    Decode and validate a JWT string.

    Raises jwt.InvalidTokenError (or a subclass) on failure so callers can
    catch it in a single except clause.
    """
    return jwt.decode(token, _SECRET, algorithms=[_ALGORITHM])


def decode_from_request() -> Optional[Dict[str, Any]]:
    """
    Extract the Bearer token from the current request's Authorization header
    and decode it.  Returns None (no exception) if the header is absent or
    the token is invalid.
    """
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return None
    try:
        return verify_token(auth[7:])
    except jwt.InvalidTokenError:
        return None


def current_identity() -> Optional[Dict[str, Any]]:
    """Return the decoded JWT payload stored on Flask's `g` by @require_jwt."""
    return getattr(g, "_jwt_identity", None)


# =============================================================================
# DECORATOR
# =============================================================================

def require_jwt(fn):
    """
    Flask route decorator that enforces JWT authentication.

    On success  → sets g._jwt_identity and calls the route handler.
    On failure  → returns 401 JSON without calling the route handler.

    Example
    ───────
    @app.post("/score")
    @require_jwt
    def score():
        identity = current_identity()   # always non-None here
        ...
    """
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        identity = decode_from_request()
        if identity is None:
            return jsonify({
                "error":   "Unauthorized",
                "detail":  "Valid Bearer JWT required",
            }), 401
        g._jwt_identity = identity
        return fn(*args, **kwargs)
    return wrapper


def require_role(*allowed_roles: str):
    """
    Decorator factory for role-based access control on top of JWT.

    Example
    ───────
    @app.get("/admin/stats")
    @require_role("admin", "superadmin")
    def admin_stats():
        ...
    """
    def decorator(fn):
        @functools.wraps(fn)
        @require_jwt
        def wrapper(*args, **kwargs):
            identity = current_identity()
            if identity and identity.get("role") not in allowed_roles:
                return jsonify({
                    "error":   "Forbidden",
                    "detail":  f"Required role: {allowed_roles}",
                }), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator
