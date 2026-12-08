import io
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password
from django.core import mail
from django.core.management import call_command
from django.db import connections
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from .models import AuthRateBucket, EmailChallenge
from .verification import digest


User = get_user_model()
PASSWORD = "Violet-River-92!Synthetic"
MAIL_SETTINGS = {"ALLOWED_HOSTS": ["testserver"], "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend"}


class ProtocolHelpers:
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def post(self, endpoint, data, client=None):
        client = client or self.client
        csrf = client.get(reverse("accounts:csrf")).json()["csrfToken"]
        return client.post(reverse("accounts:" + endpoint), json.dumps(data), content_type="application/json", HTTP_X_CSRFTOKEN=csrf)

    def code(self):
        return re.search(r"Use ([0-9]{6})", mail.outbox[-1].body).group(1)

    def signup(self, email="person@example.test", password=PASSWORD):
        response = self.post("register", {"email": email, "password": password, "first_name": "Sam"})
        self.assertEqual(response.status_code, 201)
        return response.json()["verification"], self.code()

    def verify(self, challenge, code, client=None):
        return self.post("verify_email", {"verification_id": challenge["id"], "code": code}, client)

    def user(self, **fields):
        return User.objects.create_user("person@example.test", PASSWORD, email_verified=True, **fields)


@override_settings(**MAIL_SETTINGS)
class VerificationTests(ProtocolHelpers, TestCase):
    def test_signup_creates_no_user_until_single_use_email_proof(self):
        challenge, code = self.signup()
        self.assertFalse(User.objects.exists())
        pending = EmailChallenge.objects.get()
        self.assertTrue(check_password(PASSWORD, pending.password_hash))
        self.assertNotEqual(pending.code_digest, code)
        self.assertNotIn("code", challenge)
        self.assertEqual(pending.expires_at - pending.sent_at, timedelta(minutes=30))
        self.assertEqual(self.verify(challenge, code).json(), {"verified": True, "purpose": "signup"})
        user = User.objects.get()
        self.assertTrue(user.email_verified and user.is_active and user.login_email_code_enabled)
        self.assertTrue(user.check_password(PASSWORD))
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 403)
        self.assertEqual(self.verify(challenge, code).status_code, 400)
        pending.refresh_from_db()
        self.assertEqual((pending.password_hash, pending.code_digest), ("", ""))

    def test_leading_zero_is_required_and_preserved(self):
        with patch("accounts.verification.secrets.randbelow", return_value=7):
            challenge, code = self.signup()
        self.assertEqual(code, "000007")
        self.assertEqual(self.verify(challenge, "7").status_code, 400)
        self.assertEqual(self.verify(challenge, code).status_code, 200)

    def test_expiry_at_exact_thirty_minutes_is_rejected(self):
        challenge, code = self.signup()
        expiry = EmailChallenge.objects.get().expires_at
        with patch("accounts.verification.timezone.now", return_value=expiry):
            response = self.verify(challenge, code)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["code"], "code_expired")
        self.assertFalse(User.objects.exists())

    def test_code_immediately_before_expiry_is_accepted(self):
        challenge, code = self.signup()
        expiry = EmailChallenge.objects.get().expires_at
        with patch("accounts.verification.timezone.now", return_value=expiry - timedelta(microseconds=1)):
            self.assertEqual(self.verify(challenge, code).status_code, 200)

    def test_resend_changes_id_and_code_and_rejects_all_previous_values(self):
        challenge, old_code = self.signup()
        issued_at = EmailChallenge.objects.get().sent_at
        response = self.post("resend_email", {"verification_id": challenge["id"]})
        self.assertEqual(response.status_code, 429)
        self.assertIn("Retry-After", response.headers)
        with patch("accounts.verification.timezone.now", return_value=issued_at + timedelta(seconds=61)):
            response = self.post("resend_email", {"verification_id": challenge["id"]})
        self.assertEqual(response.status_code, 202)
        replacement, new_code = response.json()["verification"], self.code()
        self.assertNotEqual(replacement["id"], challenge["id"])
        self.assertNotEqual(new_code, old_code)
        self.assertEqual(self.verify(challenge, old_code).status_code, 400)
        self.assertEqual(self.verify(replacement, old_code).status_code, 400)
        self.assertEqual(self.verify(replacement, new_code).status_code, 200)

    def test_five_wrong_codes_lock_challenge_and_resend_does_not_reset_email_budget(self):
        challenge, code = self.signup()
        wrong = "111111" if code != "111111" else "222222"
        for _ in range(5):
            self.assertEqual(self.verify(challenge, wrong).status_code, 400)
        response = self.verify(challenge, code)
        self.assertEqual(response.json()["code"], "code_locked")
        before = AuthRateBucket.objects.get(key=digest("rate.verify-email", "person@example.test")).count
        issued_at = EmailChallenge.objects.get().sent_at
        with patch("accounts.verification.timezone.now", return_value=issued_at + timedelta(seconds=61)):
            replacement = self.post("resend_email", {"verification_id": challenge["id"]}).json()["verification"]
        self.assertNotEqual(replacement["id"], challenge["id"])
        self.assertEqual(AuthRateBucket.objects.get(key=digest("rate.verify-email", "person@example.test")).count, before)

    def test_send_budget_survives_new_challenges_and_hourly_limit(self):
        challenge, _ = self.signup()
        start = EmailChallenge.objects.get().sent_at
        for count in range(1, 5):
            with patch("accounts.verification.timezone.now", return_value=start + timedelta(seconds=61 * count)):
                response = self.post("resend_email", {"verification_id": challenge["id"]})
            self.assertEqual(response.status_code, 202)
            challenge = response.json()["verification"]
        with patch("accounts.verification.timezone.now", return_value=start + timedelta(minutes=6)):
            self.assertEqual(self.post("resend_email", {"verification_id": challenge["id"]}).status_code, 429)
        self.assertEqual(len(mail.outbox), 5)

    def test_twenty_email_attempts_remain_limited_after_four_resends(self):
        challenge, code = self.signup()
        start = EmailChallenge.objects.get().sent_at
        for generation in range(4):
            wrong = "111111" if code != "111111" else "222222"
            for _ in range(5):
                self.assertEqual(self.verify(challenge, wrong).status_code, 400)
            with patch("accounts.verification.timezone.now", return_value=start + timedelta(seconds=61 * (generation + 1))):
                response = self.post("resend_email", {"verification_id": challenge["id"]})
            self.assertEqual(response.status_code, 202)
            challenge, code = response.json()["verification"], self.code()
        self.assertEqual(self.verify(challenge, code).status_code, 429)
        self.assertFalse(User.objects.exists())

    def test_initial_delivery_failures_are_controlled_and_still_rate_limited(self):
        with patch("accounts.verification.send_mail", return_value=0):
            for _ in range(5):
                response = self.post("register", {"email": "person@example.test", "password": PASSWORD})
                self.assertEqual(response.status_code, 503)
            self.assertEqual(self.post("register", {"email": "person@example.test", "password": PASSWORD}).status_code, 429)
        self.assertFalse(User.objects.exists())
        self.assertEqual(EmailChallenge.objects.get().code_digest, "")

    def test_password_guessing_has_a_durable_email_budget(self):
        for _ in range(10):
            self.assertEqual(self.post("login", {"email": "unknown@example.test", "password": "wrong"}).status_code, 400)
        response = self.post("login", {"email": "unknown@example.test", "password": "wrong"})
        self.assertEqual(response.status_code, 429)
        self.assertEqual(int(response["Retry-After"]), response.json()["retry_after"])

    def test_delivery_failure_preserves_old_code_and_never_activates_signup(self):
        challenge, code = self.signup()
        start = EmailChallenge.objects.get().sent_at
        with patch("accounts.verification.timezone.now", return_value=start + timedelta(seconds=61)), patch("accounts.verification.send_mail", side_effect=OSError("private smtp detail")):
            response = self.post("resend_email", {"verification_id": challenge["id"]})
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("private smtp detail", response.content.decode())
        self.assertFalse(User.objects.exists())
        self.assertEqual(self.verify(challenge, code).status_code, 200)

    def test_existing_registered_email_does_not_change_password_or_send_mail(self):
        user = self.user()
        response = self.post("register", {"email": user.email.upper(), "password": "Different-River-93!Synthetic"})
        self.assertEqual(response.status_code, 201)
        self.assertIn("verification", response.json())
        self.assertEqual(len(mail.outbox), 0)
        user.refresh_from_db()
        self.assertTrue(user.check_password(PASSWORD))

    def test_expired_signup_can_request_a_fresh_code_without_creating_account(self):
        challenge, old_code = self.signup()
        expiry = EmailChallenge.objects.get().expires_at
        with patch("accounts.verification.timezone.now", return_value=expiry + timedelta(seconds=1)):
            replacement = self.post("resend_email", {"verification_id": challenge["id"]})
            self.assertEqual(replacement.status_code, 202)
            self.assertFalse(User.objects.exists())
            self.assertEqual(self.verify(challenge, old_code).status_code, 400)
            self.assertEqual(self.verify(replacement.json()["verification"], self.code()).status_code, 200)

    def test_malformed_code_and_unknown_id_never_create_a_user(self):
        challenge, _ = self.signup()
        for value in (123456, "12345", "123456\n", "１２３４５６", "abcdef", " 123456"):
            with self.subTest(value=value):
                self.assertEqual(self.verify(challenge, value).status_code, 400)
        self.assertEqual(self.verify({"id": "00000000-0000-0000-0000-000000000000"}, "123456").status_code, 400)
        self.assertFalse(User.objects.exists())

    def test_restarting_pending_signup_cannot_activate_the_previous_password(self):
        original, old_code = self.signup()
        start = EmailChallenge.objects.get().sent_at
        new_password = "Different-River-93!Synthetic"
        with patch("accounts.verification.timezone.now", return_value=start + timedelta(seconds=61)):
            replacement, new_code = self.signup(password=new_password)
        self.assertEqual(self.verify(original, old_code).status_code, 400)
        self.assertEqual(self.verify(replacement, new_code).status_code, 200)
        self.assertTrue(User.objects.get().check_password(new_password))

    def test_optional_login_requires_code_before_session_and_rotates_csrf(self):
        user = self.user()
        response = self.post("login", {"email": user.email, "password": PASSWORD})
        self.assertEqual(response.status_code, 202)
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 403)
        response = self.verify(response.json()["verification"], self.code())
        self.assertEqual(response.status_code, 200)
        self.assertIn("csrfToken", response.json())
        self.assertEqual(response.json()["user"]["id"], user.pk)
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 200)

    def test_disabled_login_codes_still_require_password_and_verified_email(self):
        user = self.user(login_email_code_enabled=False)
        self.assertEqual(self.post("login", {"email": user.email, "password": "wrong"}).status_code, 400)
        self.assertEqual(self.post("login", {"email": user.email, "password": PASSWORD}).status_code, 200)
        user.email_verified = False
        user.save(update_fields=["email_verified"])
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 403)
        response = self.post("login", {"email": user.email, "password": PASSWORD})
        self.assertEqual(response.status_code, 202)
        self.assertEqual(self.verify(response.json()["verification"], self.code()).status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.email_verified)

    def test_password_change_or_deactivation_invalidates_pending_login(self):
        user = self.user()
        pending = self.post("login", {"email": user.email, "password": PASSWORD}).json()["verification"]
        code = self.code()
        user.set_password("Changed-River-95!Synthetic")
        user.save(update_fields=["password"])
        self.assertEqual(self.verify(pending, code).status_code, 400)
        user.is_active = False
        user.save(update_fields=["is_active"])
        self.assertEqual(self.verify(pending, code).status_code, 400)

    def test_setting_change_requires_password_email_code_and_same_session(self):
        user = self.user()
        self.client.force_login(user)
        self.assertEqual(self.post("login_email_code_setting", {"password": "wrong", "enabled": False}).status_code, 400)
        response = self.post("login_email_code_setting", {"password": PASSWORD, "enabled": False})
        self.assertEqual(response.status_code, 202)
        pending, code = response.json()["verification"], self.code()
        user.refresh_from_db()
        self.assertTrue(user.login_email_code_enabled)
        other = Client(enforce_csrf_checks=True)
        other.force_login(user)
        self.assertEqual(self.verify(pending, code, other).status_code, 403)
        response = self.verify(pending, code)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["user"]["login_email_code_enabled"])
        user.refresh_from_db()
        self.assertFalse(user.login_email_code_enabled)
        self.assertEqual(self.post("login_email_code_setting", {"password": PASSWORD, "enabled": "true"}).status_code, 400)

    def test_codes_cannot_be_used_for_a_different_account_or_purpose(self):
        with patch("accounts.verification.secrets.randbelow", side_effect=[123456, 654321]):
            first, first_code = self.signup()
            second, second_code = self.signup("second@example.test")
        self.assertEqual(self.verify(second, first_code).status_code, 400)
        self.assertEqual(self.verify(second, second_code).status_code, 200)

    def test_cleanup_removes_only_stale_temporary_auth_data(self):
        challenge, _ = self.signup()
        old = timezone.now() - timedelta(hours=25)
        EmailChallenge.objects.update(updated_at=old)
        user = self.user()
        call_command("prune_auth_challenges", stdout=io.StringIO())
        self.assertTrue(EmailChallenge.objects.exists())
        call_command("prune_auth_challenges", execute=True, stdout=io.StringIO())
        self.assertFalse(EmailChallenge.objects.exists())
        self.assertTrue(User.objects.filter(pk=user.pk).exists())


@override_settings(**MAIL_SETTINGS)
class ConcurrentVerificationTests(ProtocolHelpers, TransactionTestCase):
    def test_two_concurrent_valid_submissions_only_activate_once(self):
        challenge, code = self.signup()

        def submit():
            connections.close_all()
            try:
                client = Client(enforce_csrf_checks=True)
                return self.verify(challenge, code, client).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as workers:
            results = list(workers.map(lambda _: submit(), range(2)))
        self.assertEqual(sorted(results), [200, 400])
        self.assertEqual(User.objects.count(), 1)
