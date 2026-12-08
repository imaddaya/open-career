"""Exercise local proxy/mail configuration boundaries without live providers."""

import os
import subprocess
import sys

from django.test import Client, SimpleTestCase, override_settings

from config import integration_settings


@override_settings(
    ALLOWED_HOSTS=integration_settings.ALLOWED_HOSTS,
    CSRF_TRUSTED_ORIGINS=integration_settings.CSRF_TRUSTED_ORIGINS,
    SESSION_COOKIE_NAME=integration_settings.SESSION_COOKIE_NAME,
    CSRF_COOKIE_NAME=integration_settings.CSRF_COOKIE_NAME,
)
class IntegrationOriginTests(SimpleTestCase):
    def setUp(self):
        self.browser = Client(enforce_csrf_checks=True, HTTP_HOST="backend:8000")

    def token(self):
        response = self.browser.get("/api/v1/auth/csrf/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("open_career_integration_csrf", response.cookies)
        self.assertNotIn("csrftoken", response.cookies)
        self.assertEqual(response.cookies["open_career_integration_csrf"]["domain"], "")
        return response.json()["csrfToken"]

    def test_exact_frontend_origin_and_token_allow_forwarded_logout(self):
        response = self.browser.post(
            "/api/v1/auth/logout/",
            HTTP_ORIGIN="http://127.0.0.1:3100",
            HTTP_X_CSRFTOKEN=self.token(),
        )
        self.assertEqual(response.status_code, 204)
        self.assertIn("no-store", response.headers["Cache-Control"])

    def test_trusted_origin_does_not_replace_csrf_token(self):
        self.token()
        response = self.browser.post(
            "/api/v1/auth/logout/", HTTP_ORIGIN="http://127.0.0.1:3100"
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json(), {"detail": "CSRF verification failed."})

    def test_other_origins_are_rejected_even_with_valid_token(self):
        token = self.token()
        for origin in (
            "http://127.0.0.1:3101",
            "http://localhost:3100",
            "https://untrusted.example",
        ):
            with self.subTest(origin=origin):
                response = self.browser.post(
                    "/api/v1/auth/logout/",
                    HTTP_ORIGIN=origin,
                    HTTP_X_CSRFTOKEN=token,
                )
                self.assertEqual(response.status_code, 403)

    def test_unlisted_backend_host_is_rejected(self):
        response = self.browser.get("/api/health/", HTTP_HOST="untrusted.example")
        self.assertEqual(response.status_code, 400)


class EmailConfigurationTests(SimpleTestCase):
    def test_smtp_startup_requires_credentials_sender_and_encryption(self):
        environment = {
            **os.environ, "DJANGO_SETTINGS_MODULE": "config.settings", "EMAIL_DELIVERY_MODE": "smtp",
            "EMAIL_HOST": "smtp.example.test", "EMAIL_PORT": "587", "EMAIL_USE_TLS": "true", "EMAIL_USE_SSL": "false",
            "EMAIL_HOST_USER": "sender@example.com", "EMAIL_HOST_PASSWORD": "SyntheticAppPasswordNotReal",
            "DEFAULT_FROM_EMAIL": "Open Career <sender@example.com>",
        }
        cases = [({}, True), ({"EMAIL_USE_TLS": "false"}, False),
                 ({"EMAIL_USE_SSL": "true"}, False), ({"EMAIL_HOST_PASSWORD": ""}, False),
                 ({"DEFAULT_FROM_EMAIL": ""}, False), ({"DEFAULT_FROM_EMAIL": "invalid-sender"}, False),
                 ({"EMAIL_DELIVERY_MODE": "unknown"}, False)]
        for changes, valid in cases:
            with self.subTest(changes=changes):
                result = subprocess.run([sys.executable, "manage.py", "check"], env={**environment, **changes},
                                        capture_output=True, text=True, timeout=20)
                self.assertEqual(result.returncode == 0, valid)
