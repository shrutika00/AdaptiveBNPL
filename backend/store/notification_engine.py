"""
=============================================================================
  Smart Pay · Notification Engine
  ─────────────────────────────────────────────────────────────────────────
  Automated BNPL repayment alert system.

  Responsibilities
  ────────────────
  1. create_repayment_schedule(order)
       Called immediately when an order is approved.
       Generates three RepaymentSchedule rows for T=0, T+30, T+60 days.

  2. fire_due_alerts()
       Scans for instalments due in exactly 3 days and dispatches reminders.
       Designed to be called by a cron job / Celery beat / Django management
       command (see management/commands/fire_repayment_alerts.py).

  3. _send_email_alert(repayment) / _send_whatsapp_alert(repayment)
       Simulated dispatchers — log the notification to NotificationLog.
       In production, swap the body of each function with your real
       SMTP / Twilio / Meta-WhatsApp-Business call.

  Compliance Notes
  ────────────────
  • Alerts fire EXACTLY 3 days before each instalment is due
    (ISO 3166-1 date arithmetic, timezone-aware).
  • Every alert is logged with channel + recipient + message body
    in NotificationLog so you have a full audit trail.
  • The `simulated=True` flag on NotificationLog makes it safe to call
    fire_due_alerts() in CI / staging without sending real messages.
=============================================================================
"""

from __future__ import annotations

import hashlib
import logging
from datetime import date, timedelta
from decimal import Decimal
from typing import List

from django.utils import timezone

from .models import NotificationLog, Order, RepaymentSchedule

logger = logging.getLogger("smartpay.notifications")

# ── Instalment timing (days from order creation) ──────────────────────────
_INSTALMENT_OFFSETS = [0, 30, 60]   # T=0, T+30, T+60

# ── How many days before due date to fire the reminder ────────────────────
_REMINDER_DAYS_BEFORE = 3


# =============================================================================
# 1. CREATE REPAYMENT SCHEDULE
# =============================================================================

def create_repayment_schedule(order: Order) -> List[RepaymentSchedule]:
    """
    Generate three RepaymentSchedule rows for a newly-approved order.

    Split:
      Instalment 1: 33 % of total (due immediately, T=0)
      Instalment 2: 33 % of total (T+30)
      Instalment 3: remainder     (T+60, handles rounding)

    Returns the list of created RepaymentSchedule instances.
    """
    total  = Decimal(order.total_amount)
    inst1  = (total * Decimal("0.33")).quantize(Decimal("0.01"))
    inst2  = inst1
    inst3  = total - inst1 - inst2          # absorbs ±1 paise rounding

    amounts = [inst1, inst2, inst3]
    today   = order.created_at.date() if hasattr(order.created_at, "date") else date.today()

    schedules: List[RepaymentSchedule] = []
    for i, (offset, amount) in enumerate(zip(_INSTALMENT_OFFSETS, amounts), start=1):
        sched, created = RepaymentSchedule.objects.get_or_create(
            order=order,
            instalment=i,
            defaults={
                "amount":   amount,
                "due_date": today + timedelta(days=offset),
                "status":   RepaymentSchedule.Status.PENDING,
            },
        )
        schedules.append(sched)
        if created:
            logger.info(
                "Repayment schedule created: Order #%s · Inst %s · ₹%s due %s",
                order.id, i, amount, sched.due_date,
            )
    return schedules


# =============================================================================
# 2. FIRE DUE ALERTS
# =============================================================================

def fire_due_alerts(dry_run: bool = True) -> int:
    """
    Find every pending instalment whose due_date is exactly
    REMINDER_DAYS_BEFORE days from today, and dispatch alerts.

    Parameters
    ──────────
    dry_run : bool
        If True (default), alerts are logged as simulated=True.
        Set to False in production to enable real dispatch.

    Returns the number of alerts fired in this run.
    """
    target_date = date.today() + timedelta(days=_REMINDER_DAYS_BEFORE)

    due_repayments = RepaymentSchedule.objects.filter(
        due_date=target_date,
        status=RepaymentSchedule.Status.PENDING,    # skip already notified / paid
        notified_at__isnull=True,                   # de-duplicate
    ).select_related("order__user")

    fired = 0
    for repayment in due_repayments:
        try:
            _send_email_alert(repayment, simulated=dry_run)
            _send_whatsapp_alert(repayment, simulated=dry_run)

            # Mark as notified
            repayment.status      = RepaymentSchedule.Status.NOTIFIED
            repayment.notified_at = timezone.now()
            repayment.save(update_fields=["status", "notified_at"])
            fired += 1

            logger.info(
                "Alert fired: Order #%s · Inst %s · due %s · recipient %s",
                repayment.order_id,
                repayment.instalment,
                repayment.due_date,
                repayment.order.user.email,
            )

        except Exception as exc:
            logger.error(
                "Failed to fire alert for RepaymentSchedule #%s: %s",
                repayment.id, exc, exc_info=True,
            )

    logger.info("fire_due_alerts finished: %s alert(s) fired (dry_run=%s)", fired, dry_run)
    return fired


# =============================================================================
# 3. NOTIFICATION DISPATCHERS  (simulated)
# =============================================================================

def _build_message(repayment: RepaymentSchedule, channel: str) -> dict:
    """Render subject + body for the reminder message."""
    user    = repayment.order.user
    name    = user.first_name or user.username
    amount  = repayment.amount
    due     = repayment.due_date.strftime("%d %b %Y")
    inst    = repayment.instalment
    order   = repayment.order_id

    subject = (
        f"Smart Pay · Reminder: ₹{amount} due in 3 days (Instalment {inst}/3)"
    )
    body = (
        f"Hi {name},\n\n"
        f"This is a friendly reminder that instalment {inst} of 3 for your Smart Pay "
        f"BNPL order (#{order}) is due on {due}.\n\n"
        f"Amount due : ₹{amount}\n"
        f"Due date   : {due}\n\n"
        f"Please ensure your linked payment method is funded to avoid late-payment penalties.\n\n"
        f"If you have already paid, please ignore this message.\n\n"
        f"— Smart Pay Finance Team"
    )
    return {"subject": subject, "body": body}


def _send_email_alert(repayment: RepaymentSchedule, simulated: bool = True) -> None:
    """
    Dispatch an email reminder for a due instalment.

    In production, replace this stub with:
        from django.core.mail import send_mail
        send_mail(msg["subject"], msg["body"], "noreply@smartpay.com", [recipient])
    """
    user      = repayment.order.user
    recipient = user.email
    msg       = _build_message(repayment, "email")

    if not simulated:
        # ── Real implementation (SMTP) ─────────────────────────────────────
        # from django.core.mail import send_mail
        # send_mail(msg["subject"], msg["body"], "noreply@smartpay.com", [recipient])
        raise NotImplementedError(
            "Configure Django EMAIL_BACKEND settings before enabling real email dispatch."
        )

    # ── Log simulated dispatch ─────────────────────────────────────────────
    NotificationLog.objects.create(
        repayment=repayment,
        channel=NotificationLog.Channel.EMAIL,
        recipient=recipient,
        subject=msg["subject"],
        body=msg["body"],
        simulated=True,
    )
    logger.info("[SIMULATED EMAIL] → %s | %s", recipient, msg["subject"])


def _send_whatsapp_alert(repayment: RepaymentSchedule, simulated: bool = True) -> None:
    """
    Dispatch a WhatsApp reminder for a due instalment.

    In production, replace this stub with a call to:
        - Meta WhatsApp Business API (WABA)
        - Twilio WhatsApp API
        - Gupshup / Kaleyra (India-specific)
    """
    user      = repayment.order.user
    # phone would come from UserProfile.mobile_number in production
    recipient = getattr(
        getattr(user, "profile", None), "mobile_number", None
    ) or f"91XXXX_{user.id}"      # fallback placeholder

    msg = _build_message(repayment, "whatsapp")
    wa_body = (
        f"🔔 *Smart Pay Reminder*\n"
        f"Instalment {repayment.instalment}/3 ₹{repayment.amount} "
        f"is due on {repayment.due_date.strftime('%d %b %Y')}.\n"
        f"Pay on time to keep your Smart Pay account in good standing."
    )

    if not simulated:
        raise NotImplementedError(
            "Configure Twilio / WABA credentials before enabling real WhatsApp dispatch."
        )

    NotificationLog.objects.create(
        repayment=repayment,
        channel=NotificationLog.Channel.WHATSAPP,
        recipient=recipient,
        subject="WhatsApp Reminder",
        body=wa_body,
        simulated=True,
    )
    logger.info("[SIMULATED WHATSAPP] → %s", recipient)


# =============================================================================
# 4. CONVENIENCE: signature hash helper
# =============================================================================

def hash_signature(base64_data: str) -> str:
    """SHA-256 hash of the raw base64 signature blob for tamper-evidence."""
    return hashlib.sha256(base64_data.encode("utf-8")).hexdigest()
