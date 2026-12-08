from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.models import AuthRateBucket, EmailChallenge


class Command(BaseCommand):
    help = "Prune auth challenge/rate data older than 24 hours; never delete user accounts."

    def add_arguments(self, parser):
        parser.add_argument("--execute", action="store_true", help="Delete matching temporary records; default is count-only.")

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(hours=24)
        challenges = EmailChallenge.objects.filter(updated_at__lt=cutoff)
        budgets = AuthRateBucket.objects.filter(window_started_at__lt=cutoff)
        counts = (challenges.count(), budgets.count())
        if options["execute"]:
            challenges.delete()
            budgets.delete()
        action = "Pruned" if options["execute"] else "Would prune"
        self.stdout.write(f"{action} {counts[0]} challenges and {counts[1]} rate buckets; user accounts untouched.")
