from datetime import timedelta
from concurrent.futures import ThreadPoolExecutor
from smtplib import SMTPException
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.db import connections
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from .models import EmailChallenge
from .test_verification import MAIL_SETTINGS, PASSWORD, ProtocolHelpers


User = get_user_model()
NEW_PASSWORD = "Marigold-Sky-739!New"


@override_settings(**MAIL_SETTINGS)
class PasswordRecoveryTests(ProtocolHelpers, TestCase):
    def request_reset(self, email="person@example.test"):
        response = self.post("forgot_password", {"email": email})
        self.assertEqual(response.status_code, 202)
        return response.json()["verification"]

    def complete(self, challenge, code, password=NEW_PASSWORD):
        return self.post("reset_password", {"verification_id": challenge["id"], "code": code, "password": password})

    def test_request_parity_for_known_unknown_and_inactive_without_account_changes(self):
        active = self.user()
        inactive = User.objects.create_user("inactive@example.test", PASSWORD, is_active=False)
        original = active.password
        challenges = [self.request_reset(email) for email in (active.email, "unknown@example.test", inactive.email)]
        self.assertEqual(len(mail.outbox), 1)
        for challenge in challenges:
            self.assertEqual(challenge["purpose"], "password_reset")
            self.assertEqual(set(challenge), {"id", "purpose", "email", "expires_at", "resend_after"})
            self.assertEqual(self.post("forgot_password", {"email": challenge["email"]}).status_code, 429)
        active.refresh_from_db()
        inactive.refresh_from_db()
        self.assertEqual(active.password, original)
        self.assertFalse(inactive.is_active)

    def test_success_invalidates_sessions_and_old_auth_codes_without_auto_login(self):
        user = self.user(login_email_code_enabled=False)
        first, second = Client(enforce_csrf_checks=True), Client(enforce_csrf_checks=True)
        first.force_login(user)
        second.force_login(user)
        self.assertEqual(first.get(reverse("accounts:me")).status_code, 200)
        challenge = self.request_reset()
        code = self.code()
        response = self.complete(challenge, code)
        self.assertEqual(response.json(), {"reset": True, "notification_sent": True})
        self.assertEqual(response.headers["Cache-Control"].find("no-store") >= 0, True)
        user.refresh_from_db()
        self.assertTrue(user.check_password(NEW_PASSWORD))
        self.assertFalse(user.login_email_code_enabled)
        self.assertTrue(user.email_verified)
        self.assertEqual(mail.outbox[-1].subject, "Your Open Career password was changed")
        self.assertNotIn(NEW_PASSWORD, mail.outbox[-1].body)
        self.assertNotIn(code, mail.outbox[-1].body)
        for client in (self.client, first, second):
            self.assertEqual(client.get(reverse("accounts:me")).status_code, 403)
        self.assertEqual(self.complete(challenge, code).status_code, 400)
        self.assertEqual(self.post("login", {"email": user.email, "password": PASSWORD}).status_code, 400)
        self.assertEqual(self.post("login", {"email": user.email, "password": NEW_PASSWORD}).status_code, 200)

    def test_reset_preserves_enabled_login_codes_and_invalidates_pending_login_and_setting(self):
        user = self.user()
        login_challenge = self.post("login", {"email": user.email, "password": PASSWORD}).json()["verification"]
        login_code = self.code()
        owner = Client(enforce_csrf_checks=True)
        owner.force_login(user)
        setting = self.post("login_email_code_setting", {"password": PASSWORD, "enabled": False}, owner).json()["verification"]
        setting_code = self.code()
        reset = self.request_reset()
        self.assertEqual(self.complete(reset, self.code()).status_code, 200)
        self.assertEqual(self.verify(login_challenge, login_code).status_code, 400)
        self.assertEqual(self.verify(setting, setting_code, owner).status_code, 403)
        # A reset does not bypass the pre-existing login email cooldown.
        self.assertEqual(self.post("login", {"email": user.email, "password": NEW_PASSWORD}).status_code, 429)
        with patch("accounts.verification.timezone.now", return_value=timezone.now() + timedelta(seconds=61)):
            response = self.post("login", {"email": user.email, "password": NEW_PASSWORD})
        self.assertEqual(response.status_code, 202)
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 403)

    def test_expiry_at_exact_boundary_and_resend_recovery(self):
        self.user()
        challenge = self.request_reset()
        code = self.code()
        row = EmailChallenge.objects.get(purpose="password_reset")
        with patch("accounts.verification.timezone.now", return_value=row.expires_at):
            self.assertEqual(self.complete(challenge, code).json()["code"], "code_expired")
            replacement = self.post("resend_email", {"verification_id": challenge["id"]})
        self.assertEqual(replacement.status_code, 202)
        self.assertEqual(self.complete(replacement.json()["verification"], self.code()).status_code, 200)

    def test_resend_invalidates_prior_id_and_code(self):
        self.user()
        challenge = self.request_reset()
        code = self.code()
        row = EmailChallenge.objects.get(purpose="password_reset")
        with patch("accounts.verification.timezone.now", return_value=row.sent_at + timedelta(seconds=61)):
            replacement = self.post("resend_email", {"verification_id": challenge["id"]}).json()["verification"]
        new_code = self.code()
        self.assertNotEqual(code, new_code)
        self.assertEqual(self.complete(challenge, code).status_code, 400)
        self.assertEqual(self.complete(replacement, code).status_code, 400)
        self.assertEqual(self.complete(replacement, new_code).status_code, 200)

    def test_unknown_account_resend_is_generic_and_never_sends(self):
        challenge = self.request_reset("unknown@example.test")
        row = EmailChallenge.objects.get()
        with patch("accounts.verification.timezone.now", return_value=row.sent_at + timedelta(seconds=61)):
            response = self.post("resend_email", {"verification_id": challenge["id"]})
        self.assertEqual(response.status_code, 202)
        self.assertEqual(response.json()["verification"]["purpose"], "password_reset")
        self.assertEqual(len(mail.outbox), 0)
        self.assertFalse(User.objects.exists())

    def test_five_wrong_codes_lock_and_do_not_change_password(self):
        user = self.user()
        challenge = self.request_reset()
        code = self.code()
        wrong = "111111" if code != "111111" else "222222"
        for _ in range(5):
            self.assertEqual(self.complete(challenge, wrong).status_code, 400)
        self.assertEqual(self.complete(challenge, code).json()["code"], "code_locked")
        user.refresh_from_db()
        self.assertTrue(user.check_password(PASSWORD))

    def test_reset_codes_and_other_auth_purposes_are_not_interchangeable(self):
        self.user()
        reset = self.request_reset()
        self.assertEqual(self.verify(reset, self.code()).status_code, 400)
        login = self.post("login", {"email": "person@example.test", "password": PASSWORD}).json()["verification"]
        self.assertEqual(self.complete(login, self.code()).status_code, 400)

    def test_new_password_policy_and_reuse_reject_without_consuming_valid_code(self):
        self.user(first_name="AlexanderCypress")
        challenge = self.request_reset()
        code = self.code()
        for password in ("short", "x" * 129, "123456789012345", "alexandercypress", PASSWORD):
            response = self.complete(challenge, code, password)
            self.assertEqual(response.status_code, 400)
            self.assertIn("password", response.json())
        self.assertEqual(self.complete(challenge, code, "  silver meadow lantern voyage  ").status_code, 200)
        self.assertTrue(User.objects.get().check_password("  silver meadow lantern voyage  "))

    def test_deactivation_email_and_password_changes_invalidate_reset(self):
        user = self.user()
        challenge = self.request_reset()
        code = self.code()
        for field, value in (("is_active", False), ("email", "changed@example.test"), ("password", "!changed")):
            original = getattr(user, field)
            setattr(user, field, value)
            user.save(update_fields=[field])
            self.assertEqual(self.complete(challenge, code).status_code, 400)
            setattr(user, field, original)
            user.save(update_fields=[field])
        self.assertEqual(self.complete(challenge, code).status_code, 200)

    def test_delivery_failure_leaves_account_unchanged_and_previous_code_valid(self):
        user = self.user()
        challenge = self.request_reset()
        code = self.code()
        row = EmailChallenge.objects.get()
        with patch("accounts.verification.timezone.now", return_value=row.sent_at + timedelta(seconds=61)), patch("accounts.verification.send_mail", side_effect=SMTPException):
            response = self.post("resend_email", {"verification_id": challenge["id"]})
        self.assertEqual(response.status_code, 503)
        user.refresh_from_db()
        self.assertTrue(user.check_password(PASSWORD))
        self.assertEqual(self.complete(challenge, code).status_code, 200)

    def test_notification_failure_does_not_undo_password_change(self):
        self.user()
        challenge = self.request_reset()
        code = self.code()
        with patch("accounts.verification.send_mail", side_effect=SMTPException):
            response = self.complete(challenge, code)
        self.assertEqual(response.json(), {"reset": True, "notification_sent": False})
        self.assertTrue(User.objects.get().check_password(NEW_PASSWORD))

    def test_csrf_and_strict_json_inputs(self):
        for endpoint, payload in (("forgot_password", {"email": "person@example.test"}), ("reset_password", {})):
            response = self.client.post(reverse("accounts:" + endpoint), payload, content_type="application/json")
            self.assertEqual(response.status_code, 403)
        self.assertEqual(self.post("forgot_password", {"email": "bad"}).status_code, 400)
        self.assertEqual(self.post("forgot_password", {"email": "person@example.test", "is_staff": True}).status_code, 400)
        self.user()
        challenge = self.request_reset()
        self.assertEqual(self.post("reset_password", {"verification_id": challenge["id"], "code": 123456, "password": NEW_PASSWORD}).status_code, 400)


@override_settings(**MAIL_SETTINGS)
class ConcurrentPasswordRecoveryTests(ProtocolHelpers, TransactionTestCase):
    def test_concurrent_reset_only_changes_password_once(self):
        user = self.user()
        challenge = self.post("forgot_password", {"email": user.email}).json()["verification"]
        code = self.code()

        def submit():
            connections.close_all()
            try:
                return self.post("reset_password", {
                    "verification_id": challenge["id"], "code": code, "password": NEW_PASSWORD,
                }, Client(enforce_csrf_checks=True)).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as workers:
            results = list(workers.map(lambda _: submit(), range(2)))
        self.assertEqual(sorted(results), [200, 400])
        user.refresh_from_db()
        self.assertTrue(user.check_password(NEW_PASSWORD))
        self.assertEqual(sum(message.subject == "Your Open Career password was changed" for message in mail.outbox), 1)
