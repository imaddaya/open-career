from django.db.models.signals import post_delete
from django.dispatch import receiver

from .models import ApplicantCV
from .storage import queue_deletion


@receiver(post_delete, sender=ApplicantCV)
def remove_cv_file(sender, instance, using, **kwargs):
    # Also covers cascading account deletion; queued in the same transaction.
    queue_deletion(instance.storage_id, using)
