import hashlib
import json
import uuid
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .models import Product, PaymentHistory, UserProfile, SignedAgreement, Order
from .notification_engine import create_repayment_schedule, hash_signature


@require_GET
def get_payment_behavior(request, user_id):
    """
    Returns behavioral data for a user, specifically the count of late payments.
    """
    try:
        late_count = PaymentHistory.objects.filter(user_id=user_id, status="LATE").count()
        return JsonResponse({
            "success": True,
            "user_id": user_id,
            "late_payments": late_count,
            "behavior_risk": "High" if late_count > 0 else "Low"
        })
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


@require_GET
def product_list(request):
    """
    Simple JSON API returning all products, with optional ?q= search.
    """
    qs = Product.objects.all().order_by("name")
    query = request.GET.get("q")
    if query:
        qs = qs.filter(name__icontains=query)

    data = [
        {
            "id": p.id,
            "name": p.name,
            "price": float(p.price),
            "description": p.description,
            "image_url": p.image_url,
            "category": p.category,
            "risk_level": p.risk_level,
        }
        for p in qs
    ]
    return JsonResponse({"products": data})


@csrf_exempt
@require_POST
def login_user(request):
    try:
        data     = json.loads(request.body)
        email    = data.get("email")
        password = data.get("password")

        try:
            user_obj = User.objects.get(email=email)
            username = user_obj.username
        except User.DoesNotExist:
            return JsonResponse({"success": False, "error": "User not found"}, status=404)

        user_obj = authenticate(request, username=username, password=password)

        if user_obj is not None:
            login(request, user_obj)
            profile, _ = UserProfile.objects.get_or_create(user=user_obj)

            # ── Fetch a Flask JWT for this user so the frontend can call /score ──
            # We call /refresh-token (no password required) which now accepts
            # any valid email, not just demo accounts.
            flask_token  = None
            credit_limit = 75_000.0
            try:
                import urllib.request as _urllib
                req_data = json.dumps({"email": email}).encode()
                flask_req = _urllib.Request(
                    "http://127.0.0.1:5000/refresh-token",
                    data=req_data,
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with _urllib.urlopen(flask_req, timeout=2) as resp:
                    flask_data   = json.loads(resp.read().decode())
                    flask_token  = flask_data.get("token")
                    credit_limit = flask_data.get("user", {}).get("credit_limit", 75_000.0)
            except Exception:
                # Flask is offline — token will be fetched by silentReauth on mount
                pass

            response_body = {
                "success": True,
                "user": {
                    "id":           user_obj.id,
                    "name":         user_obj.first_name or user_obj.username,
                    "email":        user_obj.email,
                    "credit_limit": credit_limit,
                    "kyc_status":   profile.kyc_status,
                },
            }
            # Only include token if we got one — UserContext checks for it
            if flask_token:
                response_body["token"] = flask_token

            return JsonResponse(response_body)
        else:
            return JsonResponse({"success": False, "error": "Invalid credentials"}, status=401)
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)



@csrf_exempt
@require_POST
def signup_user(request):
    try:
        data = json.loads(request.body)
        name = data.get("name", "")
        email = data.get("email")
        password = data.get("password")

        if User.objects.filter(email=email).exists():
            return JsonResponse({"success": False, "error": "Email already exists"}, status=400)

        username = email.split('@')[0] + "_" + str(User.objects.count())
        user = User.objects.create_user(username=username, email=email, password=password)
        user.first_name = name
        user.save()

        login(request, user)
        profile, _ = UserProfile.objects.get_or_create(user=user)
        return JsonResponse({
            "success": True,
            "user": {
                "id": user.id,
                "name": user.first_name or user.username,
                "email": user.email,
                "credit_limit": 75000.0,
                "kyc_status": profile.kyc_status
            }
        })
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


@csrf_exempt
@require_POST
def logout_user(request):
    logout(request)
    return JsonResponse({"success": True})


@csrf_exempt
@require_POST
def record_consent(request):
    try:
        data = json.loads(request.body)
        user_id = data.get("user_id")
        if not user_id:
            return JsonResponse({"success": False, "error": "User ID required"}, status=400)
            
        from .models import UserProfile
        from django.utils import timezone
        
        # In a real app we'd get the user from request.user, but for this demo using user_id
        profile, created = UserProfile.objects.get_or_create(user_id=user_id)
        profile.agreement_accepted = timezone.now()
        profile.save()
        
        return JsonResponse({"success": True, "timestamp": profile.agreement_accepted})
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


@csrf_exempt
@require_POST
def submit_kyc(request):
    try:
        data = json.loads(request.body)
        user_id = data.get("user_id")
        id_number = data.get("id_number", "")
        
        if not user_id or not id_number:
            return JsonResponse({"success": False, "error": "User ID and ID Number required"}, status=400)
            
        profile, _ = UserProfile.objects.get_or_create(user_id=user_id)
        profile.id_number = id_number
        profile.kyc_status = "pending"
        profile.save()
        
        return JsonResponse({"success": True, "kyc_status": profile.kyc_status})
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


@require_GET
def get_profile(request):
    """
    Returns the current user's profile data.
    Note: In a real app we'd use request.user.
    Simplified here: expects ?email= query param or assumes authenticated session.
    """
    if not request.user.is_authenticated:
         # For the demo, let's try to find based on session if available, 
         # or just return 401. Your frontend is session-based.
         return JsonResponse({"error": "Unauthorized"}, status=401)
    
    user = request.user
    profile, _ = UserProfile.objects.get_or_create(user=user)
    
    return JsonResponse({
        "id": user.id,
        "name": user.first_name or user.username,
        "email": user.email,
        "credit_limit": 75000.0,
        "kyc_status": profile.kyc_status
    })


@require_GET
def get_admin_stats(request):
    """
    Aggregates live analytics from the PostgreSQL database.
    Called by the Flask /admin/stats proxy endpoint.

    Returns:
      loan_summary  – approved / rejected / pending counts
      trend         – weekly approved vs rejected (last 8 weeks)
      kyc_summary   – KYC status breakdown
      total_users   – all registered users
    """
    from django.contrib.auth.models import User
    from django.db.models import Count
    from django.utils import timezone
    from datetime import timedelta
    from .models import Order, UserProfile

    try:
        # ── Loan summary ──────────────────────────────────────────────────
        loan_qs = Order.objects.values("status").annotate(count=Count("id"))
        loan_map = {row["status"]: row["count"] for row in loan_qs}
        approved = loan_map.get("approved", 0)
        rejected = loan_map.get("rejected", 0)
        pending  = loan_map.get("pending",  0)

        loan_summary = {
            "approved": approved,
            "rejected": rejected,
            "pending":  pending,
            "total":    approved + rejected + pending,
        }

        # ── 8-week weekly trend ───────────────────────────────────────────
        trend = []
        now = timezone.now()
        for week_back in range(7, -1, -1):
            week_start = now - timedelta(weeks=week_back + 1)
            week_end   = now - timedelta(weeks=week_back)
            week_orders = Order.objects.filter(
                created_at__gte=week_start,
                created_at__lt=week_end,
            )
            w_approved = week_orders.filter(status="approved").count()
            w_rejected = week_orders.filter(status="rejected").count()
            trend.append({
                "label":    f"Week {8 - week_back}",
                "approved": w_approved,
                "rejected": w_rejected,
            })

        # ── KYC summary ───────────────────────────────────────────────────
        kyc_qs = UserProfile.objects.values("kyc_status").annotate(count=Count("id"))
        kyc_map = {row["kyc_status"]: row["count"] for row in kyc_qs}
        kyc_summary = {
            "approved": kyc_map.get("approved", 0),
            "pending":  kyc_map.get("pending",  0),
            "rejected": kyc_map.get("rejected", 0),
        }

        # ── Total users ───────────────────────────────────────────────────
        total_users = User.objects.count()

        return JsonResponse({
            "loan_summary": loan_summary,
            "trend":        trend,
            "kyc_summary":  kyc_summary,
            "total_users":  total_users,
        })

    except Exception as exc:
        return JsonResponse({"error": str(exc)}, status=500)


# =============================================================================
# DIGITAL SIGNATURE  —  POST /api/save-signature/
# =============================================================================

@csrf_exempt
@require_POST
def save_signature(request):
    """
    Persist the user's digital signature before the AI scoring call.

    Request body (JSON)
    ───────────────────
    {
      "user_id":        int,
      "signature_data": "data:image/png;base64,iVBOR…",   # canvas toDataURL()
      "total_amount":   float,
      "transaction_ref": str   # optional; auto-generated if absent
    }

    Response
    ────────
    {
      "success":         true,
      "transaction_ref": "<uuid>",
      "signature_hash":  "<sha256>",
      "signed_at":       "<iso8601>"
    }
    """
    try:
        body          = json.loads(request.body)
        user_id       = body.get("user_id")
        sig_data      = body.get("signature_data", "")
        total_amount  = body.get("total_amount", 0)
        tx_ref        = body.get("transaction_ref") or str(uuid.uuid4())

        # ── Validation ───────────────────────────────────────────────────
        if not sig_data or not sig_data.startswith("data:image"):
            return JsonResponse(
                {"success": False, "error": "Invalid or missing signature_data"},
                status=400,
            )
        if not user_id:
            return JsonResponse(
                {"success": False, "error": "user_id is required"},
                status=400,
            )

        user = User.objects.get(pk=user_id)

        # ── SHA-256 tamper-evidence hash ──────────────────────────────────
        # Strip the data-URI prefix before hashing so only the raw b64 is hashed
        raw_b64      = sig_data.split(",", 1)[-1]
        sig_hash     = hash_signature(raw_b64)

        # ── Persist ───────────────────────────────────────────────────────
        agreement = SignedAgreement.objects.create(
            user            = user,
            transaction_ref = tx_ref,
            total_amount    = total_amount,
            signature_data  = sig_data,
            signature_hash  = sig_hash,
            ip_address      = request.META.get("REMOTE_ADDR"),
            user_agent      = request.META.get("HTTP_USER_AGENT", "")[:512],
        )

        return JsonResponse({
            "success":         True,
            "transaction_ref": tx_ref,
            "signature_hash":  sig_hash,
            "signed_at":       agreement.signed_at.isoformat(),
        })

    except User.DoesNotExist:
        return JsonResponse({"success": False, "error": "User not found"}, status=404)
    except Exception as exc:
        return JsonResponse({"success": False, "error": str(exc)}, status=500)

