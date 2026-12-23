from decimal import Decimal
from django.core.management.base import BaseCommand
from django.utils import timezone
from jobs.models import Job


class Command(BaseCommand):
    help = "Create explicitly fictional local demo vacancies; never imports real employers or salaries."

    def handle(self, *args, **options):
        for index, (title, location, arrangement) in enumerate([("Junior Backend Developer", "Beirut, Lebanon", "hybrid"), ("Graduate Frontend Developer", "Remote", "remote"), ("Junior Data Developer", "Cairo, Egypt", "onsite")], 1):
            Job.objects.update_or_create(source_url=f"https://example.test/demo-jobs/{index}", defaults={
                "title": title, "company": f"Demo Studio {index} (fictional)", "company_location": "Beirut, Lebanon", "location": location,
                "arrangement": arrangement, "eligible_countries": ["Lebanon", "Egypt"] if arrangement == "remote" else [], "time_zones": "UTC+02 to UTC+03" if arrangement == "remote" else "",
                "required_skills": ["Python", "SQL"] if index != 2 else ["JavaScript", "React"], "optional_skills": ["Git"],
                "description": "Fictional local demonstration vacancy. No employer is accepting applications at this URL.",
                "salary_min": Decimal("1000"), "salary_max": Decimal("1500"), "currency": "USD", "pay_period": "month",
                "salary_source": f"https://example.test/demo-jobs/{index}", "source_id": f"DEMO-{index}", "published_at": timezone.now(), "is_demo": True,
            })
        self.stdout.write("Three fictional local vacancies ready.")
