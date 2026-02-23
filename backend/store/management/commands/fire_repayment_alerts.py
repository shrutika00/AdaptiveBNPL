"""
Django management command: fire_repayment_alerts
─────────────────────────────────────────────────
Usage:
   python manage.py fire_repayment_alerts            # dry-run (safe, won't send real messages)
   python manage.py fire_repayment_alerts --live     # live mode (configure SMTP/Twilio first)

Intended to be scheduled via:
   cron:         0 8 * * * python manage.py fire_repayment_alerts
   Celery beat:  task: store.tasks.fire_repayment_alerts (every 24h)
   GitHub Actions / Cloud Scheduler for serverless setups
"""

from django.core.management.base import BaseCommand

from store.notification_engine import fire_due_alerts


class Command(BaseCommand):
    help = "Fire repayment reminder alerts for instalments due in 3 days."

    def add_arguments(self, parser):
        parser.add_argument(
            "--live",
            action="store_true",
            default=False,
            help="Run in live mode (sends real emails/WhatsApp). Default: dry-run.",
        )

    def handle(self, *args, **options):
        is_live = options["live"]
        mode    = "LIVE" if is_live else "DRY-RUN"
        self.stdout.write(f"[NotificationEngine] Running in {mode} mode…")

        fired = fire_due_alerts(dry_run=not is_live)

        self.stdout.write(
            self.style.SUCCESS(
                f"[NotificationEngine] Done — {fired} alert(s) dispatched ({mode})."
            )
        )
