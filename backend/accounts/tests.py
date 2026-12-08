import json
import re
from unittest.mock import patch

from django.conf import settings
from django.core import mail
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import Client, TestCase, override_settings
from django.urls import reverse


User = get_user_model()
PASSWORD = "Violet-River-92!Synthetic"


class UserModelTests(TestCase):
    def test_personal_user_has_normalized_email_and_hashed_password(self):
        user = User.objects.create_user("  Applicant@Example.COM  ", PASSWORD)
        self.assertEqual(user.email, "applicant@example.com")
        self.assertTrue(user.check_password(PASSWORD))
        self.assertNotEqual(user.password, PASSWORD)
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)
        self.assertFalse(user.email_verified)

    def test_email_is_required(self):
        for email in (None, "", "   "):
            with self.subTest(email=email), self.assertRaises(ValueError):
                User.objects.create_user(email, PASSWORD)

    def test_database_rejects_case_variant_even_when_save_is_bypassed(self):
        User.objects.create_user("person@example.com", PASSWORD)
        with self.assertRaises(IntegrityError), transaction.atomic():
            User.objects.bulk_create([User(email="PERSON@example.com", password="!")])

    def test_natural_key_lookup_ignores_email_case(self):
        user = User.objects.create_user("person@example.com", PASSWORD)
        self.assertEqual(User.objects.get_by_natural_key("PERSON@EXAMPLE.COM"), user)

    def test_explicit_superuser_creation_sets_required_flags(self):
        user = User.objects.create_superuser("admin@example.com", PASSWORD)
        self.assertTrue(user.is_staff)
        self.assertTrue(user.is_superuser)
        self.assertTrue(user.is_active)

    def test_superuser_cannot_disable_required_flags(self):
        for flag in ("is_staff", "is_superuser", "is_active"):
            with self.subTest(flag=flag), self.assertRaises(ValueError):
                User.objects.create_superuser("admin@example.com", PASSWORD, **{flag: False})


@override_settings(ALLOWED_HOSTS=["testserver"], EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class AccountApiTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def create_verified(self, email, password=PASSWORD, **fields):
        return User.objects.create_user(email, password, email_verified=True, login_email_code_enabled=False, **fields)

    def complete_signup(self, response):
        self.assertEqual(response.status_code, 201)
        code = re.search(r"Use ([0-9]{6})", mail.outbox[-1].body).group(1)
        return self.post("verify_email", {"verification_id": response.json()["verification"]["id"], "code": code})

    def csrf(self, client=None):
        client = client or self.client
        response = client.get(reverse("accounts:csrf"))
        self.assertEqual(response.status_code, 200)
        return response.json()["csrfToken"]

    def post(self, endpoint, data, client=None):
        client = client or self.client
        return client.post(
            reverse(f"accounts:{endpoint}"),
            json.dumps(data),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.csrf(client),
        )

    def test_registration_creates_only_an_unprivileged_personal_account(self):
        response = self.post(
            "register",
            {"email": "Applicant@Example.COM", "password": PASSWORD, "first_name": "Sam"},
        )
        self.assertEqual(response.status_code, 201)
        self.assertFalse(User.objects.exists())
        self.assertEqual(self.complete_signup(response).status_code, 200)
        user = User.objects.get()
        self.assertEqual(user.email, "applicant@example.com")
        self.assertEqual(user.first_name, "Sam")
        self.assertTrue(user.email_verified)
        self.assertTrue(user.check_password(PASSWORD))
        self.assertFalse(user.is_staff or user.is_superuser)
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 403)

    def test_registration_rejects_duplicate_case_variant(self):
        self.create_verified("person@example.com")
        response = self.post("register", {"email": "PERSON@example.com", "password": PASSWORD})
        self.assertEqual(response.status_code, 201)
        self.assertIn("verification", response.json())
        self.assertEqual(len(mail.outbox), 0)
        self.assertEqual(User.objects.count(), 1)

    def test_registration_handles_concurrent_unique_insert_failure(self):
        pending = self.post("register", {"email": "person@example.com", "password": PASSWORD})
        with patch.object(User.objects, "create", side_effect=IntegrityError):
            response = self.complete_signup(pending)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["code"], "invalid_code")
        self.assertFalse(User.objects.exists())

    def test_registration_rejects_invalid_email_and_weak_passwords(self):
        for payload in (
            {"email": "invalid", "password": PASSWORD},
            {"email": "person@example.com", "password": "short"},
            {"email": "person@example.com", "password": "12345678"},
            {"email": "person@example.com"},
            {"password": PASSWORD},
        ):
            with self.subTest(fields=list(payload)):
                self.assertEqual(self.post("register", payload).status_code, 400)
        self.assertFalse(User.objects.exists())

    def test_registration_rejects_privilege_and_identity_injection(self):
        for field in ("is_staff", "is_superuser", "is_active", "email_verified", "id", "groups", "login_email_code_enabled"):
            with self.subTest(field=field):
                response = self.post(
                    "register", {"email": "person@example.com", "password": PASSWORD, field: True}
                )
                self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.exists())

    def test_signup_password_policy_rejects_weak_inputs_without_sending_mail(self):
        for password, expected in (
            ("Cedar!River927", "at least 15"),
            ("Q7!" * 43, "128"),
            ("password", "too common"),
            ("123456789012345", "entirely numeric"),
            ("alexandercypress", "too similar"),
        ):
            with self.subTest(expected=expected):
                response = self.post("register", {
                    "email": "person@example.test", "first_name": "AlexanderCypress", "password": password,
                })
                self.assertEqual(response.status_code, 400)
                self.assertIn(expected, " ".join(response.json()["password"]))
        self.assertFalse(User.objects.exists())
        self.assertEqual(len(mail.outbox), 0)

    def test_signup_accepts_password_length_boundaries_and_passphrases(self):
        for index, password in enumerate(("Cedar!River927x", "qJ7!" * 32, "silver meadow lantern voyage")):
            with self.subTest(length=len(password)):
                response = self.post("register", {"email": f"policy-{index}@example.test", "password": password})
                self.assertEqual(response.status_code, 201)
        self.assertFalse(User.objects.exists())
        self.assertEqual(len(mail.outbox), 3)

    def test_existing_short_password_still_authenticates(self):
        self.create_verified("legacy@example.test", password="Old!739abc")
        response = self.post("login", {"email": "legacy@example.test", "password": "Old!739abc"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["user"]["email"], "legacy@example.test")

    def test_registration_does_not_strip_password_whitespace(self):
        password = "  " + PASSWORD + "  "
        pending = self.post("register", {"email": "person@example.com", "password": password})
        self.assertEqual(self.complete_signup(pending).status_code, 200)
        user = User.objects.get()
        self.assertTrue(user.check_password(password))
        self.assertFalse(user.check_password(PASSWORD))

    def test_anonymous_mutations_require_csrf(self):
        for endpoint in ("register", "login", "logout", "verify_email", "resend_email", "login_email_code_setting"):
            with self.subTest(endpoint=endpoint):
                response = self.client.post(
                    reverse(f"accounts:{endpoint}"),
                    json.dumps({"email": "person@example.com", "password": PASSWORD}),
                    content_type="application/json",
                )
                self.assertEqual(response.status_code, 403)
                self.assertEqual(response.json(), {"detail": "CSRF verification failed."})
        self.assertFalse(User.objects.exists())

    def test_csrf_rejects_foreign_origin_even_with_valid_token(self):
        response = self.client.post(
            reverse("accounts:register"),
            json.dumps({"email": "person@example.com", "password": PASSWORD}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.csrf(),
            HTTP_ORIGIN="https://untrusted.example",
        )
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.exists())

    def test_login_establishes_session_and_returns_only_own_public_account_fields(self):
        user = self.create_verified("person@example.com")
        response = self.post("login", {"email": "PERSON@EXAMPLE.COM", "password": PASSWORD})
        self.assertEqual(response.status_code, 200)
        self.assertIn("csrfToken", response.json())
        self.assertTrue(self.client.cookies[settings.SESSION_COOKIE_NAME]["httponly"])
        me = self.client.get(reverse("accounts:me"))
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["user"]["id"], user.pk)
        self.assertEqual(set(me.json()["user"]), {"id", "email", "first_name", "last_name", "email_verified", "login_email_code_enabled"})
        self.assertIn("no-store", me.headers["Cache-Control"])

    def test_login_failure_does_not_distinguish_unknown_inactive_and_wrong_password(self):
        self.create_verified("person@example.com")
        self.create_verified("inactive@example.com", is_active=False)
        for email in ("missing@example.com", "inactive@example.com", "person@example.com"):
            with self.subTest(email=email):
                response = self.post("login", {"email": email, "password": "wrong-password"})
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.json(), {"detail": "Invalid email or password."})
                self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 403)

    def test_login_rejects_malformed_and_unknown_fields(self):
        for payload in ({}, {"email": "not-email", "password": PASSWORD},
                        {"email": "person@example.com", "password": PASSWORD, "is_staff": True}):
            with self.subTest(fields=list(payload)):
                self.assertEqual(self.post("login", payload).status_code, 400)

    def test_login_rotates_csrf_and_logout_requires_the_new_token(self):
        self.create_verified("person@example.com")
        old_token = self.csrf()
        response = self.client.post(
            reverse("accounts:login"),
            json.dumps({"email": "person@example.com", "password": PASSWORD}),
            content_type="application/json", HTTP_X_CSRFTOKEN=old_token,
        )
        self.assertEqual(response.status_code, 200)
        new_token = response.json()["csrfToken"]
        self.assertEqual(
            self.client.post(reverse("accounts:logout"), HTTP_X_CSRFTOKEN=old_token).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(reverse("accounts:logout"), HTTP_X_CSRFTOKEN=new_token).status_code,
            204,
        )
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 403)

    def test_logout_invalidates_saved_session_cookie(self):
        self.create_verified("person@example.com")
        self.post("login", {"email": "person@example.com", "password": PASSWORD})
        saved_session = self.client.cookies[settings.SESSION_COOKIE_NAME].value
        self.assertEqual(self.post("logout", {}).status_code, 204)
        other = Client()
        other.cookies[settings.SESSION_COOKIE_NAME] = saved_session
        self.assertEqual(other.get(reverse("accounts:me")).status_code, 403)

    def test_logout_is_idempotent_with_valid_csrf(self):
        self.assertEqual(self.post("logout", {}).status_code, 204)

    def test_personal_account_access_is_isolated_between_sessions(self):
        first = self.create_verified("first@example.com")
        second = self.create_verified("second@example.com")
        other = Client(enforce_csrf_checks=True)
        self.client.force_login(first)
        other.force_login(second)
        self.assertEqual(self.client.get(reverse("accounts:me")).json()["user"]["id"], first.pk)
        self.assertEqual(other.get(reverse("accounts:me")).json()["user"]["id"], second.pk)
        targeted = self.client.get(reverse("accounts:me"), {"user_id": second.pk})
        self.assertEqual(targeted.json()["user"]["id"], first.pk)
        self.assertEqual(self.client.get(f"/api/v1/accounts/{second.pk}/").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/accounts/").status_code, 404)

    def test_anonymous_and_deactivated_accounts_cannot_read_me(self):
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 403)
        user = self.create_verified("person@example.com")
        self.client.force_login(user)
        user.is_active = False
        user.save(update_fields=["is_active"])
        self.assertEqual(self.client.get(reverse("accounts:me")).status_code, 403)

    def test_invalid_json_and_wrong_content_type_return_controlled_errors(self):
        for endpoint in ("register", "login"):
            with self.subTest(endpoint=endpoint):
                response = self.client.post(reverse(f"accounts:{endpoint}"), "{broken",
                                            content_type="application/json", HTTP_X_CSRFTOKEN=self.csrf())
                self.assertEqual(response.status_code, 400)
                for value in ([], None, "text"):
                    response = self.post(endpoint, value)
                    self.assertEqual(response.status_code, 400)
                response = self.client.post(reverse(f"accounts:{endpoint}"), "anything",
                                            content_type="text/plain", HTTP_X_CSRFTOKEN=self.csrf())
                self.assertEqual(response.status_code, 415)

    def test_get_does_not_create_or_authenticate_or_sign_out_accounts(self):
        for endpoint in ("register", "login", "logout", "verify_email", "resend_email", "login_email_code_setting"):
            with self.subTest(endpoint=endpoint):
                self.assertEqual(self.client.get(reverse(f"accounts:{endpoint}")).status_code, 405)
        self.assertFalse(User.objects.exists())

    def test_csrf_and_account_responses_are_not_cached(self):
        response = self.client.get(reverse("accounts:csrf"))
        self.assertIn("no-store", response.headers["Cache-Control"])
        response = self.post("register", {"email": "person@example.com", "password": PASSWORD})
        self.assertIn("no-store", response.headers["Cache-Control"])
