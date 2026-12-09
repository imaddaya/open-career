from django.conf import settings
from django.db import models


class ApplicantProfile(models.Model):
    """Optional owner-supplied private data, separate from account privileges."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, primary_key=True, on_delete=models.CASCADE, related_name="applicant_profile")
    headline = models.CharField(max_length=160, blank=True, default="")
    location = models.CharField(max_length=160, blank=True, default="")
    about = models.TextField(max_length=2000, blank=True, default="")
    portfolio_url = models.URLField(max_length=2048, blank=True, default="")
    github_url = models.URLField(max_length=2048, blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)
