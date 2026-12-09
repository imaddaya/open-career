import os
import uuid
from pathlib import Path

from django.conf import settings
from django.db import DatabaseError, transaction


def blob_path(storage_id):
    # Only internal UUIDs ever enter a storage path. Submitted filenames do not.
    return Path(settings.CV_STORAGE_ROOT) / (str(uuid.UUID(str(storage_id))) + ".pdf")


def delete_blob(storage_id):
    blob_path(storage_id).unlink(missing_ok=True)


def write_blob(upload):
    storage_id = uuid.uuid4()
    path = blob_path(storage_id)
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    created = False
    try:
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        created = True
        with os.fdopen(fd, "wb") as target:
            upload.seek(0)
            for chunk in upload.chunks():
                target.write(chunk)
            target.flush()
            os.fsync(target.fileno())
    except OSError:
        if created:
            path.unlink(missing_ok=True)
        raise
    return storage_id


def clean_pending(storage_id, using="default"):
    from .models import ApplicantCV, PendingCVDeletion

    try:
        if ApplicantCV.objects.using(using).filter(storage_id=storage_id).exists():
            return False
        delete_blob(storage_id)
        PendingCVDeletion.objects.using(using).filter(storage_id=storage_id).delete()
        return True
    except (OSError, DatabaseError):
        # Keep the durable record; never turn a committed removal into a false
        # rollback response or expose a private storage path in an API error.
        return False


def queue_deletion(storage_id, using="default"):
    from .models import PendingCVDeletion

    PendingCVDeletion.objects.using(using).get_or_create(storage_id=storage_id)
    transaction.on_commit(lambda: clean_pending(storage_id, using), using=using)
