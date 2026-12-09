import json
from concurrent.futures import ThreadPoolExecutor

from django.contrib.auth import SESSION_KEY, get_user_model
from django.core import mail
from django.db import IntegrityError, connections, transaction
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.urls import reverse

from .models import ApplicantProfile


User = get_user_model()
PASSWORD = "Violet-River-92!Synthetic"
TEST_SETTINGS = {"ALLOWED_HOSTS": ["testserver"], "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend"}
FIELDS = ("headline", "location", "about", "portfolio_url", "github_url")


class ProfileHelpers:
    def setUp(self):
        self.owner = User.objects.create_user("owner@example.test", PASSWORD, email_verified=True)
        self.other = User.objects.create_user("other@example.test", PASSWORD, email_verified=True)
        self.client = Client(enforce_csrf_checks=True)
        self.client.force_login(self.owner)

    def patch(self, data, client=None, **headers):
        client = client or self.client
        csrf = client.get(reverse("accounts:csrf")).json()["csrfToken"]
        headers.setdefault("HTTP_X_OPEN_CAREER_USER", str(client.session.get(SESSION_KEY, "")))
        return client.patch(reverse("profiles:me"), json.dumps(data), content_type="application/json", HTTP_X_CSRFTOKEN=csrf, **headers)

    def profile(self, client=None, query=""):
        return (client or self.client).get(reverse("profiles:me") + query)


@override_settings(**TEST_SETTINGS)
class ProfileTests(ProfileHelpers, TestCase):
    def test_blank_read_is_private_truthful_and_creates_no_record(self):
        response = self.profile()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"profile": {
            "user_id": self.owner.pk, **{field: "" for field in FIELDS}, "updated_at": None,
        }})
        self.assertIn("no-store", response.headers["Cache-Control"])
        self.assertFalse(ApplicantProfile.objects.exists())

    def test_only_verified_active_sessions_can_read_or_save(self):
        anonymous = Client(enforce_csrf_checks=True)
        for client in (anonymous,):
            self.assertEqual(self.profile(client).status_code, 403)
            self.assertEqual(self.patch({"headline": "Private"}, client).status_code, 403)
        for field in ("email_verified", "is_active"):
            setattr(self.owner, field, False)
            self.owner.save(update_fields=[field])
            self.assertEqual(self.profile().status_code, 403)
            self.assertEqual(self.patch({"headline": "Private"}).status_code, 403)
            setattr(self.owner, field, True)
            self.owner.save(update_fields=[field])
            self.client.force_login(self.owner)
        self.assertFalse(ApplicantProfile.objects.exists())

    def test_first_save_trims_values_and_preserves_internal_paragraphs(self):
        original = {field: getattr(self.owner, field) for field in ("email", "first_name", "password", "is_staff", "email_verified", "login_email_code_enabled")}
        response = self.patch({
            "headline": "  Software developer  ", "location": "  Cairo, Egypt  ",
            "about": "  First paragraph.\n\nSecond paragraph.  ",
            "portfolio_url": " https://portfolio.example.test/project ", "github_url": " https://github.com/synthetic-profile ",
        })
        self.assertEqual(response.status_code, 200)
        data = response.json()["profile"]
        self.assertEqual(data["user_id"], self.owner.pk)
        self.assertEqual(data["headline"], "Software developer")
        self.assertEqual(data["location"], "Cairo, Egypt")
        self.assertEqual(data["about"], "First paragraph.\n\nSecond paragraph.")
        self.assertEqual(data["portfolio_url"], "https://portfolio.example.test/project")
        self.assertIsNotNone(data["updated_at"])
        self.assertEqual(ApplicantProfile.objects.count(), 1)
        self.owner.refresh_from_db()
        self.assertEqual(original, {field: getattr(self.owner, field) for field in original})
        self.assertEqual(len(mail.outbox), 0)

    def test_partial_update_and_blank_clear_preserve_omitted_fields(self):
        self.assertEqual(self.patch({"headline": "Developer", "about": "Keep this."}).status_code, 200)
        response = self.patch({"headline": "  ", "location": "Remote"})
        self.assertEqual(response.status_code, 200)
        data = response.json()["profile"]
        self.assertEqual((data["headline"], data["location"], data["about"]), ("", "Remote", "Keep this."))
        self.assertEqual(self.profile().json()["profile"], data)

    def test_two_owners_and_foreign_query_parameters_are_isolated(self):
        self.patch({"headline": "Owner private"})
        other_client = Client(enforce_csrf_checks=True)
        other_client.force_login(self.other)
        self.assertEqual(self.profile(other_client, f"?user_id={self.owner.pk}").json()["profile"]["headline"], "")
        self.assertEqual(self.patch({"headline": "Other private"}, other_client).status_code, 200)
        data = self.profile(query=f"?user_id={self.other.pk}&id={self.other.pk}").json()["profile"]
        self.assertEqual((data["user_id"], data["headline"]), (self.owner.pk, "Owner private"))
        self.assertEqual(ApplicantProfile.objects.get(user=self.other).headline, "Other private")
        self.assertEqual(self.client.get(f"/api/v1/applicants/{self.other.pk}/").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/applicants/").status_code, 404)

    def test_client_owned_identity_privilege_and_timestamp_fields_are_rejected(self):
        for field in ("id", "user", "user_id", "updated_at", "email", "first_name", "is_staff", "is_superuser", "email_verified", "login_email_code_enabled"):
            with self.subTest(field=field):
                self.assertEqual(self.patch({"headline": "Should not save", field: self.other.pk}).status_code, 400)
        self.assertFalse(ApplicantProfile.objects.exists())
        self.owner.refresh_from_db()
        self.assertFalse(self.owner.is_staff or self.owner.is_superuser)

    def test_account_switch_precondition_prevents_writing_a_new_session_owner(self):
        self.patch({"headline": "Owner private"})
        other_client = Client(enforce_csrf_checks=True)
        other_client.force_login(self.other)
        response = self.patch({"headline": "Old editor must not write here"}, other_client, HTTP_X_OPEN_CAREER_USER=str(self.owner.pk))
        self.assertEqual(response.status_code, 403)
        self.assertFalse(ApplicantProfile.objects.filter(user=self.other).exists())
        self.assertEqual(ApplicantProfile.objects.get(user=self.owner).headline, "Owner private")
        self.assertEqual(self.patch({"headline": "Other private"}, other_client).status_code, 200)

    def test_missing_account_precondition_is_rejected_even_with_valid_csrf(self):
        csrf = self.client.get(reverse("accounts:csrf")).json()["csrfToken"]
        response = self.client.patch(reverse("profiles:me"), json.dumps({"headline": "Should not save"}), content_type="application/json", HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(response.status_code, 403)
        self.assertIn("no-store", response.headers["Cache-Control"])
        self.assertFalse(ApplicantProfile.objects.exists())

    def test_empty_nonobject_and_invalid_string_values_are_rejected(self):
        for payload in ({}, [], ["headline"], None):
            self.assertEqual(self.patch(payload).status_code, 400)
        for field in FIELDS:
            for value in (None, 123, False, [], {}):
                with self.subTest(field=field, kind=type(value).__name__):
                    self.assertEqual(self.patch({field: value}).status_code, 400)
        self.assertFalse(ApplicantProfile.objects.exists())

    def test_length_boundaries_and_rejection_do_not_erase_saved_values(self):
        accepted = {"headline": "h" * 160, "location": "l" * 160, "about": "a" * 2000}
        prefix = "https://portfolio.example.test/"
        accepted["portfolio_url"] = prefix + "x" * (2048 - len(prefix))
        prefix = "https://github.com/"
        accepted["github_url"] = prefix + "x" * (2048 - len(prefix))
        self.assertEqual(self.patch(accepted).status_code, 200)
        before = self.profile().json()
        for field, value in accepted.items():
            response = self.patch({field: value + "x"})
            self.assertEqual(response.status_code, 400)
            self.assertIn(field, response.json())
        self.assertEqual(self.profile().json(), before)

    def test_portfolio_accepts_http_and_https_but_never_unsafe_schemes_or_credentials(self):
        for url in ("http://portfolio.example.test/", "https://portfolio.example.test/project?tab=work#readme"):
            self.assertEqual(self.patch({"portfolio_url": url}).status_code, 200)
        for url in ("javascript:alert(1)", "data:text/html,test", "ftp://portfolio.example.test/", "//portfolio.example.test/", "not-a-url", "https://user:password@portfolio.example.test/", r"https://portfolio.example.test/a\b"):
            self.assertEqual(self.patch({"portfolio_url": url}).status_code, 400)

    def test_github_requires_https_exact_host_and_no_url_credentials(self):
        for url in ("https://github.com/synthetic-profile", "https://www.github.com/synthetic-profile/project"):
            self.assertEqual(self.patch({"github_url": url}).status_code, 200)
        for url in ("http://github.com/user", "https://github.com.evil.example/user", "https://other.example.test/user", "https://github.com@evil.example/user", "https://user@github.com/project", "javascript:alert(1)", r"https://github.com/user\project"):
            self.assertEqual(self.patch({"github_url": url}).status_code, 400)

    def test_html_like_content_is_only_json_text(self):
        text = '<script>alert("example")</script>'
        response = self.patch({"about": text})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["profile"]["about"], text)
        self.assertIn("application/json", response.headers["Content-Type"])

    def test_csrf_failures_are_normalized_uncached_and_do_not_save(self):
        for headers in ({}, {"HTTP_X_CSRFTOKEN": "invalid"}):
            response = self.client.patch(reverse("profiles:me"), json.dumps({"headline": "Private"}), content_type="application/json", **headers)
            self.assertEqual(response.status_code, 403)
            self.assertEqual(response.json(), {"detail": "CSRF verification failed."})
            self.assertIn("no-store", response.headers["Cache-Control"])
        response = self.patch({"headline": "Private"}, HTTP_ORIGIN="https://evil.example")
        self.assertEqual(response.status_code, 403)
        self.assertFalse(ApplicantProfile.objects.exists())

    def test_json_only_methods_and_malformed_inputs(self):
        csrf = self.client.get(reverse("accounts:csrf")).json()["csrfToken"]
        for method in ("post", "put", "delete"):
            response = getattr(self.client, method)(reverse("profiles:me"), "{}", content_type="application/json", HTTP_X_CSRFTOKEN=csrf)
            self.assertEqual(response.status_code, 405)
        response = self.client.patch(reverse("profiles:me"), "headline=test", content_type="application/x-www-form-urlencoded", HTTP_X_CSRFTOKEN=csrf, HTTP_X_OPEN_CAREER_USER=str(self.owner.pk))
        self.assertEqual(response.status_code, 415)
        self.assertIn("no-store", response.headers["Cache-Control"])
        response = self.client.patch(reverse("profiles:me"), "{broken", content_type="application/json", HTTP_X_CSRFTOKEN=csrf, HTTP_X_OPEN_CAREER_USER=str(self.owner.pk))
        self.assertEqual(response.status_code, 400)
        self.assertFalse(ApplicantProfile.objects.exists())

    def test_password_change_invalidates_profile_session(self):
        self.patch({"headline": "Private"})
        self.owner.set_password("New-Synthetic-Password-927!")
        self.owner.save(update_fields=["password"])
        response = self.profile()
        self.assertEqual(response.status_code, 403)
        self.assertNotIn("Private", response.content.decode())
        self.assertEqual(self.patch({"headline": "Should not save"}).status_code, 403)
        self.assertEqual(ApplicantProfile.objects.get(user=self.owner).headline, "Private")

    def test_owner_relation_is_unique_and_cascades_on_user_removal(self):
        self.patch({"headline": "Private"})
        with self.assertRaises(IntegrityError), transaction.atomic():
            ApplicantProfile.objects.create(user=self.owner)
        self.owner.delete()
        self.assertFalse(ApplicantProfile.objects.exists())


@override_settings(**TEST_SETTINGS)
class ConcurrentProfileTests(ProfileHelpers, TransactionTestCase):
    def test_concurrent_first_partial_saves_preserve_both_fields_and_one_profile(self):
        def save(payload):
            connections.close_all()
            try:
                client = Client(enforce_csrf_checks=True)
                client.force_login(self.owner)
                return self.patch(payload, client).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as workers:
            results = list(workers.map(save, ({"headline": "Developer"}, {"location": "Remote"})))
        self.assertEqual(results, [200, 200])
        self.assertEqual(ApplicantProfile.objects.count(), 1)
        profile = ApplicantProfile.objects.get(user=self.owner)
        self.assertEqual((profile.headline, profile.location), ("Developer", "Remote"))
