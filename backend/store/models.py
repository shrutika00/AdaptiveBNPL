from django.conf import settings
from django.db import models


class Product(models.Model):
    name = models.CharField(max_length=255)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    description = models.TextField(blank=True)
    image_url = models.URLField(blank=True)
    category = models.CharField(max_length=100, blank=True)
    risk_level = models.CharField(
        max_length=10, 
        choices=[('Low', 'Low'), ('Medium', 'Medium'), ('High', 'High')], 
        default='Low'
    )

    def __str__(self) -> str:
        return self.name


class UserProfile(models.Model):
    class KycStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    mobile_number = models.CharField(max_length=20, blank=True)
    id_number = models.CharField(max_length=50, blank=True)
    kyc_status = models.CharField(
        max_length=20, choices=KycStatus.choices, default=KycStatus.PENDING
    )
    agreement_accepted = models.DateTimeField(null=True, blank=True)

    def __str__(self) -> str:
        return f"{self.user.username} profile"


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="orders"
    )
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="orders")
    quantity = models.PositiveIntegerField(default=1)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    legal_consent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Order #{self.id} - {self.product.name}"


class PaymentHistory(models.Model):
    class Status(models.TextChoices):
        PAID = "PAID", "Paid"
        LATE = "LATE", "Late"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="payments"
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PAID
    )
    date = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Payment by {self.user.username} - {self.status}"


class RepaymentSchedule(models.Model):
    """
    Three-instalment BNPL repayment schedule generated when an order is approved.

    Instalment 1 → due 0 days from order date  (T=0, immediate down-payment)
    Instalment 2 → due 30 days from order date (T+30)
    Instalment 3 → due 60 days from order date (T+60)
    """

    class Status(models.TextChoices):
        PENDING   = "pending",   "Pending"
        PAID      = "paid",      "Paid"
        OVERDUE   = "overdue",   "Overdue"
        NOTIFIED  = "notified",  "Notified"  # 3-day reminder sent

    order       = models.ForeignKey(
        Order, on_delete=models.CASCADE, related_name="repayments"
    )
    instalment  = models.PositiveSmallIntegerField()          # 1, 2, or 3
    amount      = models.DecimalField(max_digits=10, decimal_places=2)
    due_date    = models.DateField()
    status      = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    notified_at = models.DateTimeField(null=True, blank=True)  # when alert was fired

    class Meta:
        unique_together = ("order", "instalment")
        ordering        = ["instalment"]

    def __str__(self) -> str:
        return (
            f"Order #{self.order_id} · Inst {self.instalment} "
            f"₹{self.amount} due {self.due_date}"
        )


class NotificationLog(models.Model):
    """
    Audit log for every automated repayment alert dispatched by the
    Notification Engine (email / WhatsApp simulation).
    """

    class Channel(models.TextChoices):
        EMAIL    = "email",    "Email"
        WHATSAPP = "whatsapp", "WhatsApp"
        SMS      = "sms",      "SMS"

    repayment   = models.ForeignKey(
        RepaymentSchedule,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    channel     = models.CharField(
        max_length=20, choices=Channel.choices, default=Channel.EMAIL
    )
    recipient   = models.CharField(max_length=255)              # email / phone
    subject     = models.CharField(max_length=255, blank=True)
    body        = models.TextField()
    sent_at     = models.DateTimeField(auto_now_add=True)
    simulated   = models.BooleanField(default=True)             # True = dry-run

    def __str__(self) -> str:
        return f"[{self.channel}] → {self.recipient} at {self.sent_at:%Y-%m-%d %H:%M}"


class SignedAgreement(models.Model):
    """
    Stores the user's digital signature (base64 PNG from the React canvas)
    alongside the transaction reference before the AI score is requested.
    This creates a legally-binding digital record.
    """
    user              = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="signed_agreements",
    )
    # Nullable so the record can be created before an Order exists
    order             = models.OneToOneField(
        Order, on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="signature",
    )
    transaction_ref   = models.CharField(max_length=64, unique=True)
    total_amount      = models.DecimalField(max_digits=10, decimal_places=2)

    # base64-encoded PNG data URI  ("data:image/png;base64,iVBOR…")
    signature_data    = models.TextField()

    # SHA-256 hash of the raw base64 payload for tamper-evidence
    signature_hash    = models.CharField(max_length=64, blank=True)

    ip_address        = models.GenericIPAddressField(null=True, blank=True)
    user_agent        = models.CharField(max_length=512, blank=True)
    signed_at         = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name        = "Signed Agreement"
        verbose_name_plural = "Signed Agreements"
        ordering            = ["-signed_at"]

    def __str__(self) -> str:
        return f"Agreement #{self.transaction_ref} · {self.user.email} · {self.signed_at:%Y-%m-%d}"
