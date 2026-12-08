"""Email ownership and optional login codes, with serialized use and durable budgets."""

import secrets
import uuid
from datetime import timedelta
from smtplib import SMTPException

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.debug import sensitive_variables

from .models import AuthRateBucket, EmailChallenge


User = get_user_model()
LIFETIME = timedelta(minutes=30)
COOLDOWN = timedelta(seconds=60)
RETENTION = timedelta(hours=24)


class VerificationError(Exception):
    def __init__(self, detail="Invalid or replaced code. Request a new code.", code="invalid_code", status=400, retry_after=None):
        self.detail, self.code, self.status, self.retry_after = detail, code, status, retry_after


def digest(context, value):
    return salted_hmac("open-career." + context, value, algorithm="sha256").hexdigest()


def consume_budget(context, subject, limit, seconds):
    now = timezone.now()
    with transaction.atomic():
        bucket, _ = AuthRateBucket.objects.select_for_update().get_or_create(
            key=digest("rate." + context, subject), defaults={"window_started_at": now}
        )
        end = bucket.window_started_at + timedelta(seconds=seconds)
        if now >= end:
            bucket.window_started_at, bucket.count = now, 0
            end = now + timedelta(seconds=seconds)
        if bucket.count >= limit:
            raise VerificationError("Too many requests. Please try again later.", "rate_limited", 429,
                                    max(1, int((end - now).total_seconds()) + 1))
        bucket.count += 1
        bucket.save(update_fields=["window_started_at", "count"])


def network_budget(request, context, limit, seconds=3600):
    # Never trust a client-supplied forwarding header. A local proxy shares this
    # network budget; per-email limits are independent of proxy/IP topology.
    consume_budget(context, request.META.get("REMOTE_ADDR", "unknown"), limit, seconds)


def password_budget(request, email):
    network_budget(request, "password-network", 50, 900)
    consume_budget("password-email", email, 10, 900)


def representation(challenge):
    return {
        "id": str(challenge.verification_id), "purpose": challenge.purpose,
        "email": challenge.email, "expires_at": challenge.expires_at.isoformat(),
        "resend_after": (challenge.sent_at + COOLDOWN).isoformat(),
    }


def _code_digest(challenge, code):
    return digest("email-code", f"{challenge.purpose}:{challenge.email}:{code}")


def _check_session(challenge, request):
    if (not request.user.is_authenticated or request.user.pk != challenge.user_id
            or not request.user.email_verified or not request.session.session_key
            or not constant_time_compare(challenge.session_digest, digest("session", request.session.session_key))):
        raise VerificationError("Sign in again before changing this setting.", "session_required", 403)


@sensitive_variables()
def _send_locked(challenge, request, fields=None):
    """Caller holds the row lock. A send failure preserves the previous code."""
    now = timezone.now()
    if challenge.sent_at and now < challenge.sent_at + COOLDOWN:
        raise VerificationError("Please wait before requesting another email.", "rate_limited", 429,
                                max(1, int((challenge.sent_at + COOLDOWN - now).total_seconds()) + 1))
    consume_budget("send-email", challenge.email, 5, 3600)
    consume_budget("send-network", request.META.get("REMOTE_ADDR", "unknown"), 20, 3600)
    # Avoid even accidental reuse of a recent code; no plaintext history needed.
    for _ in range(32):
        code = f"{secrets.randbelow(1_000_000):06d}"
        code_hash = _code_digest(challenge, code)
        if code_hash not in challenge.code_history:
            break
    else:
        return False
    descriptions = {"signup": "verify your Open Career signup", "login": "sign in to Open Career",
                    "login_setting": "confirm your Open Career login security setting"}
    if challenge.purpose == "login_setting":
        enabled = (fields or {}).get("requested_enabled", challenge.requested_enabled)
        descriptions["login_setting"] = ("enable" if enabled else "disable") + " emailed sign-in codes for your Open Career account"
    try:
        count = send_mail(
            "Your Open Career verification code",
            f"Use {code} to {descriptions[challenge.purpose]}.\n\n"
            "This code expires in 30 minutes, works once, and replaces any earlier code for this request.\n"
            "Never share this code. If you did not request it, ignore this message.\n",
            settings.DEFAULT_FROM_EMAIL, [challenge.email], fail_silently=False,
        )
    except (SMTPException, OSError, ValueError):
        return False
    if count != 1:
        return False
    for name, value in (fields or {}).items():
        setattr(challenge, name, value)
    challenge.verification_id = uuid.uuid4()
    challenge.code_digest = code_hash
    challenge.code_history = (challenge.code_history + [code_hash])[-128:]
    challenge.sent_at, challenge.expires_at = now, now + LIFETIME
    challenge.attempts, challenge.consumed_at = 0, None
    challenge.save()
    return True


def _unavailable():
    return VerificationError("We could not confirm the email was sent. Please try again later.", "email_unavailable", 503)


@sensitive_variables()
def issue_signup(request, data):
    network_budget(request, "signup-network", 20)
    # Existing-account response has the same shape and does not replace credentials.
    # Synchronous SMTP can still differ in timing; do not claim full enumeration resistance.
    if User.objects.filter(email__iexact=data["email"]).exists():
        now = timezone.now()
        return representation(EmailChallenge(email=data["email"], purpose="signup", sent_at=now, expires_at=now + LIFETIME))
    with transaction.atomic():
        challenge, _ = EmailChallenge.objects.select_for_update().get_or_create(email=data["email"], purpose="signup")
        sent = _send_locked(challenge, request, {
            "password_hash": make_password(data["password"]), "first_name": data.get("first_name", ""),
            "last_name": data.get("last_name", ""), "user": None, "session_digest": "", "requested_enabled": None,
        })
    if not sent:
        raise _unavailable()
    return representation(challenge)


@sensitive_variables()
def issue_user_challenge(request, user, purpose="login", enabled=None):
    with transaction.atomic():
        challenge, _ = EmailChallenge.objects.select_for_update().get_or_create(email=user.email, purpose=purpose)
        sent = _send_locked(challenge, request, {
            "user": user, "password_hash": user.password, "requested_enabled": enabled,
            "session_digest": digest("session", request.session.session_key) if purpose == "login_setting" else "",
        })
    if not sent:
        raise _unavailable()
    return representation(challenge)


@sensitive_variables()
def resend(request, verification_id):
    network_budget(request, "resend-network", 40)
    with transaction.atomic():
        challenge = EmailChallenge.objects.select_for_update().filter(verification_id=verification_id).first()
        if not challenge or challenge.consumed_at or not challenge.sent_at or timezone.now() >= challenge.sent_at + RETENTION:
            raise VerificationError()
        if challenge.purpose == "login_setting":
            _check_session(challenge, request)
        if challenge.purpose != "signup":
            user = User.objects.filter(pk=challenge.user_id, is_active=True, email=challenge.email).first()
            if not user or not constant_time_compare(user.password, challenge.password_hash):
                raise VerificationError()
        sent = _send_locked(challenge, request)
    if not sent:
        raise _unavailable()
    return representation(challenge)


@sensitive_variables()
def verify(request, verification_id, code):
    network_budget(request, "verify-network", 100)
    problem, result = None, None
    with transaction.atomic():
        challenge = EmailChallenge.objects.select_for_update().filter(verification_id=verification_id).first()
        if not challenge or challenge.consumed_at or not challenge.code_digest:
            raise VerificationError()
        if challenge.purpose == "login_setting":
            _check_session(challenge, request)
        if timezone.now() >= challenge.expires_at:
            raise VerificationError("This code has expired. Request a new code.", "code_expired")
        if challenge.attempts >= 5:
            raise VerificationError("Too many incorrect codes. Request a new code.", "code_locked")
        consume_budget("verify-email", challenge.email, 20, 3600)
        challenge.attempts += 1
        if not constant_time_compare(challenge.code_digest, _code_digest(challenge, code)):
            problem = VerificationError("Incorrect code. Check the latest email and try again.")
            challenge.save(update_fields=["attempts", "updated_at"])
        else:
            if challenge.purpose == "signup":
                if User.objects.filter(email__iexact=challenge.email).exists():
                    raise VerificationError()
                user = User.objects.create(
                    email=challenge.email, password=challenge.password_hash,
                    first_name=challenge.first_name, last_name=challenge.last_name,
                    email_verified=True, is_active=True, login_email_code_enabled=True,
                )
            else:
                user = User.objects.select_for_update().filter(pk=challenge.user_id, email=challenge.email, is_active=True).first()
                if not user or not constant_time_compare(user.password, challenge.password_hash):
                    raise VerificationError()
                user.email_verified = True
                if challenge.purpose == "login_setting":
                    user.login_email_code_enabled = challenge.requested_enabled
                user.save(update_fields=["email_verified", "login_email_code_enabled"])
            challenge.consumed_at = timezone.now()
            challenge.code_digest, challenge.password_hash, challenge.session_digest = "", "", ""
            challenge.first_name, challenge.last_name = "", ""
            challenge.user = user
            challenge.save()
            result = (challenge.purpose, user)
    # Raise after commit so unsuccessful code attempts cannot roll back their budget.
    if problem:
        raise problem
    return result
