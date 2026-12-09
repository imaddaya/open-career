from django.core.management.base import BaseCommand, CommandError

from cvs.models import PendingCVDeletion
from cvs.storage import clean_pending


class Command(BaseCommand):
    help = "Retry only CV files already queued for deletion; never remove current CVs."

    def handle(self, *args, **options):
        failed = 0
        keys = list(PendingCVDeletion.objects.values_list("storage_id", flat=True))
        for key in keys:
            if not clean_pending(key):
                failed += 1
        self.stdout.write(f"CV cleanup: {len(keys) - failed} removed, {failed} pending.")
        if failed:
            raise CommandError("Private CV cleanup remains pending; check the project storage service and retry.")
