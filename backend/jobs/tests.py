import json
from datetime import timedelta
from decimal import Decimal
from concurrent.futures import ThreadPoolExecutor

from django.contrib.auth import get_user_model
from django.db import IntegrityError, connections, transaction
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.utils import timezone
from .models import Application, Job

PASSWORD="Synthetic-Only-River-834!"
def fixture(**kwargs):
    data=dict(title="Junior Python Developer",company="Synthetic Company",company_location="Beirut, Lebanon",location="Remote",arrangement="remote",eligible_countries=["Lebanon"],time_zones="UTC+02",required_skills=["Python"],optional_skills=["SQL"],description="Synthetic test vacancy",salary_min=Decimal("1000"),salary_max=Decimal("1500"),currency="USD",pay_period="month",salary_source="https://example.test/salary",source_url="https://example.test/jobs/one",source_id="TEST-1",published_at=timezone.now(),is_demo=True)
    data.update(kwargs)
    return Job.objects.create(**data)

class Helpers:
    def setUp(self):
        self.user=get_user_model().objects.create_user("synthetic@example.test",PASSWORD,email_verified=True)
        self.other=get_user_model().objects.create_user("other@example.test",PASSWORD,email_verified=True)
        self.job=fixture()
        self.client=Client(enforce_csrf_checks=True)
        self.client.force_login(self.user)
    def write(self,method,url,body,client=None,owner=None):
        client=client or self.client
        token=client.get("/api/v1/auth/csrf/").json()["csrfToken"]
        return getattr(client,method)(url,json.dumps(body),content_type="application/json",HTTP_X_CSRFTOKEN=token,HTTP_X_OPEN_CAREER_USER=str(self.user.pk if owner is None else owner))
    def save_job(self,client=None,owner=None):return self.write("post","/api/v1/applications/",{"job_id":self.job.pk},client,owner)

@override_settings(ALLOWED_HOSTS=["testserver"],EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class JobTests(Helpers,TestCase):
    def test_verified_account_required_and_private_no_cache(self):
        for url in ("/api/v1/jobs/","/api/v1/applications/"):
            self.assertEqual(Client().get(url).status_code,403)
            response=self.client.get(url)
            self.assertEqual(response.status_code,200)
            self.assertIn("no-store",response.headers["Cache-Control"])
        self.user.email_verified=False;self.user.save()
        self.assertEqual(self.client.get("/api/v1/jobs/").status_code,403)
    def test_filters_sources_salary_period_and_closed_jobs(self):
        fixture(source_url="https://example.test/closed",closes_at=timezone.now()-timedelta(days=1))
        fixture(source_url="https://example.test/archived",active=False)
        result=self.client.get("/api/v1/jobs/?q=Python&location=Remote&arrangement=remote&minimum_salary=900&currency=USD&pay_period=month").json()
        self.assertEqual(result["count"],1)
        self.assertEqual(result["results"][0]["salary_source"],self.job.salary_source)
        self.assertEqual(result["results"][0]["company_location"],"Beirut, Lebanon")
        self.assertEqual(self.client.get("/api/v1/jobs/?q=unknown").json()["count"],0)
        for query in ("page=0","page=abc","arrangement=bad","minimum_salary=1000","minimum_salary=NaN&currency=USD&pay_period=month","currency=123","pay_period=week"):
            self.assertEqual(self.client.get("/api/v1/jobs/?"+query).status_code,400,query)
    def test_salary_range_database_constraint(self):
        with self.assertRaises(IntegrityError),transaction.atomic():fixture(source_url="https://example.test/bad",salary_min=Decimal("2000"))
    def test_save_is_idempotent_and_owner_scoped(self):
        self.assertEqual(self.save_job().status_code,201)
        self.assertEqual(self.save_job().status_code,200)
        self.assertEqual(Application.objects.count(),1)
        self.client.force_login(self.other)
        self.assertEqual(self.client.get("/api/v1/applications/").json()["applications"],[])
        self.assertEqual(self.save_job().status_code,403)
        self.assertEqual(self.save_job(owner=self.other.pk).status_code,201)
        self.assertEqual(Application.objects.count(),2)
    def test_csrf_and_owner_precondition(self):
        self.assertEqual(self.client.post("/api/v1/applications/",json.dumps({"job_id":self.job.pk}),content_type="application/json").status_code,403)
        self.assertEqual(self.save_job(owner=self.other.pk).status_code,403)
        self.assertFalse(Application.objects.exists())
    def test_non_object_json_is_rejected_without_server_errors(self):
        item=self.save_job().json()["application"]
        for body in ([{}], [], 1, "text", True):
            self.assertEqual(self.write("post","/api/v1/applications/",body).status_code,400)
            self.assertEqual(self.write("patch",f'/api/v1/applications/{item["id"]}/',body).status_code,400)
    def test_stage_notes_conflict_and_other_owner_access(self):
        item=self.save_job().json()["application"]
        url=f'/api/v1/applications/{item["id"]}/'
        saved=self.write("patch",url,{"version":1,"stage":"interview","notes":"Private follow-up"})
        self.assertEqual(saved.status_code,200)
        self.assertEqual(saved.json()["application"]["version"],2)
        self.assertEqual(self.write("patch",url,{"version":1,"stage":"offer"}).status_code,409)
        self.assertEqual(self.write("delete",url,{"version":1}).status_code,409)
        self.assertEqual(self.write("patch",url,{"version":2,"user_id":self.other.pk}).status_code,400)
        self.assertEqual(self.write("patch",url,{"version":2,"stage":"nonsense"}).status_code,400)
        self.assertEqual(self.write("patch",url,{"version":2,"notes":"x"*2001}).status_code,400)
        self.client.force_login(self.other)
        self.assertEqual(self.write("patch",url,{"version":2,"stage":"offer"},owner=self.other.pk).status_code,404)
        self.assertEqual(self.write("delete",url,{"version":2},owner=self.other.pk).status_code,404)
        self.client.force_login(self.user)
        self.assertEqual(self.write("delete",url,{"version":2}).status_code,204)
    def test_archived_job_stays_in_private_tracker(self):
        self.save_job();self.job.active=False;self.job.save()
        self.assertEqual(self.client.get("/api/v1/jobs/").json()["count"],0)
        self.assertEqual(len(self.client.get("/api/v1/applications/").json()["applications"]),1)
        self.assertEqual(self.save_job().status_code,404)

@override_settings(ALLOWED_HOSTS=["testserver"])
class ConcurrentJobTests(Helpers,TransactionTestCase):
    def test_two_saves_make_one_tracking_record(self):
        def save():
            connections.close_all()
            try:
                client=Client(enforce_csrf_checks=True);client.force_login(self.user)
                return self.save_job(client).status_code
            finally:connections.close_all()
        with ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda _:save(),range(2)))
        self.assertEqual(sorted(results),[200,201]);self.assertEqual(Application.objects.count(),1)
