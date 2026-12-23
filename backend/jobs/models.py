from django.conf import settings
from django.db import models
from django.db.models import F, Q


class Job(models.Model):
    title = models.CharField(max_length=180)
    company = models.CharField(max_length=180)
    company_location = models.CharField(max_length=180)
    location = models.CharField(max_length=180)
    arrangement = models.CharField(max_length=12, choices=[(x, x) for x in ("onsite", "hybrid", "remote")])
    eligible_countries = models.JSONField(default=list)
    time_zones = models.CharField(max_length=160, blank=True)
    required_skills = models.JSONField(default=list)
    optional_skills = models.JSONField(default=list)
    description = models.TextField()
    salary_min = models.DecimalField(max_digits=12, decimal_places=2)
    salary_max = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3)
    pay_period = models.CharField(max_length=10, choices=[(x,x) for x in ("hour", "month", "year")])
    salary_source = models.URLField()
    source_url = models.URLField(unique=True)
    source_id = models.CharField(max_length=100)
    published_at = models.DateTimeField()
    closes_at = models.DateTimeField(null=True, blank=True)
    active = models.BooleanField(default=True)
    is_demo = models.BooleanField(default=False)

    class Meta:
        ordering = ["-published_at", "-id"]
        constraints = [models.CheckConstraint(condition=Q(salary_min__gt=0) & Q(salary_max__gte=F("salary_min")), name="valid_job_salary")]


class Application(models.Model):
    STAGES = ("saved", "applied", "interview", "offer", "rejected", "withdrawn")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    job = models.ForeignKey(Job, on_delete=models.PROTECT)
    stage = models.CharField(max_length=12, choices=[(x,x) for x in STAGES], default="saved")
    notes = models.TextField(blank=True, max_length=2000)
    version = models.PositiveIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-id"]
        constraints = [models.UniqueConstraint(fields=["user", "job"], name="one_application_per_owner_job")]
