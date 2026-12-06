"""Initial API routes. No applicant or employer data is exposed."""

from django.urls import include, path


urlpatterns = [
    path("api/health/", include("health.urls")),
    path("api/v1/", include("accounts.urls")),
]
