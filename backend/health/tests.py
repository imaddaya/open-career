"""Operational checks only; these do not claim real PostgreSQL connectivity."""

from unittest.mock import patch

from django.db import OperationalError
from django.http import JsonResponse
from django.test import SimpleTestCase, override_settings
from django.urls import include, path, reverse
from rest_framework.views import APIView


class ProtectedProbe(APIView):
    """Test-only route that exercises the actual default API permission policy."""

    def get(self, request):
        return JsonResponse({"private": "should not be returned anonymously"})


urlpatterns = [
    path("api/health/", include("health.urls")),
    path("permission-probe/", ProtectedProbe.as_view()),
]


@override_settings(ALLOWED_HOSTS=["testserver"])
class HealthTests(SimpleTestCase):
    def test_liveness_is_public_and_does_not_query_database(self):
        with patch("health.views.connection") as database:
            response = self.client.get(reverse("health:live"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})
        database.cursor.assert_not_called()

    def test_readiness_is_public_and_checks_database(self):
        with patch("health.views.connection") as database:
            cursor = database.cursor.return_value.__enter__.return_value
            cursor.fetchone.return_value = (1,)
            response = self.client.get(reverse("health:ready"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ready"})
        cursor.execute.assert_called_once_with("SELECT 1")

    def test_readiness_returns_503_without_database_error_details(self):
        with patch("health.views.connection") as database:
            database.cursor.side_effect = OperationalError("sensitive connection information")
            response = self.client.get(reverse("health:ready"))
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"status": "unavailable"})
        self.assertNotContains(
            response, "sensitive connection information", status_code=503
        )

    def test_readiness_rejects_unexpected_database_result(self):
        with patch("health.views.connection") as database:
            database.cursor.return_value.__enter__.return_value.fetchone.return_value = None
            response = self.client.get(reverse("health:ready"))
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"status": "unavailable"})

    def test_health_checks_reject_post_without_querying_database(self):
        for name in ("health:live", "health:ready"):
            with self.subTest(endpoint=name):
                with patch("health.views.connection") as database:
                    response = self.client.post(reverse(name))
                self.assertEqual(response.status_code, 405)
                database.cursor.assert_not_called()

    def test_successful_liveness_is_not_cached(self):
        response = self.client.get(reverse("health:live"))
        self.assertIn("no-store", response.headers["Cache-Control"])

    def test_failed_readiness_is_not_cached(self):
        with patch("health.views.connection") as database:
            database.cursor.side_effect = OperationalError
            response = self.client.get(reverse("health:ready"))
        self.assertEqual(response.status_code, 503)
        self.assertIn("no-store", response.headers["Cache-Control"])

    @override_settings(ROOT_URLCONF="health.tests")
    def test_default_api_permissions_reject_anonymous_access(self):
        response = self.client.get("/permission-probe/")
        self.assertEqual(response.status_code, 403)
        self.assertNotIn("private", response.json())
