import uuid

from django.conf import settings
from django.db import models


class ApplicantCV(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, primary_key=True, on_delete=models.CASCADE, related_name="private_cv")
    version = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    storage_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    filename = models.CharField(max_length=120)
    size = models.PositiveIntegerField()
    uploaded_at = models.DateTimeField(auto_now=True)


class PendingCVDeletion(models.Model):
    """Durable retry record, never exposed by the API."""

    storage_id = models.UUIDField(primary_key=True)
    queued_at = models.DateTimeField(auto_now_add=True)
