"""Public health routes and private personal account/profile APIs."""

from django.urls import include, path


urlpatterns = [
    path("api/health/", include("health.urls")),
    path("api/v1/", include("accounts.urls")),
    path("api/v1/applicants/", include("profiles.urls")),
    path("api/v1/applicants/", include("cvs.urls")),
    path("api/v1/", include("jobs.urls")),
]
