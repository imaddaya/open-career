import io
import tempfile
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

from django.contrib.auth import SESSION_KEY, get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import DatabaseError, connections, transaction
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.test.client import encode_multipart
from django.urls import reverse

from .models import ApplicantCV, PendingCVDeletion
from .parsers import BoundedStream, CVTooLarge, MAX_BODY_BYTES, MAX_CV_BYTES
from .storage import blob_path, clean_pending


User = get_user_model()
PASSWORD = "Violet-River-92!Synthetic"
TEST_SETTINGS = {"ALLOWED_HOSTS": ["testserver"], "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend"}


def synthetic_pdf():
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>", b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>"]
    result = b"%PDF-1.4\n"
    offsets = [0]
    for number, value in enumerate(objects, 1):
        offsets.append(len(result))
        result += str(number).encode() + b" 0 obj\n" + value + b"\nendobj\n"
    xref = len(result)
    result += b"xref\n0 4\n0000000000 65535 f \n"
    result += b"".join(f"{offset:010} 00000 n \n".encode() for offset in offsets[1:])
    return result + b"trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n" + str(xref).encode() + b"\n%%EOF\n"


class CVHelpers:
    def setUp(self):
        self.private_dir = tempfile.TemporaryDirectory(prefix="open-career-cv-tests-")
        self.addCleanup(self.private_dir.cleanup)
        self.storage_settings = override_settings(CV_STORAGE_ROOT=self.private_dir.name)
        self.storage_settings.enable()
        self.addCleanup(self.storage_settings.disable)
        self.owner = User.objects.create_user("cv-owner@example.test", PASSWORD, email_verified=True)
        self.other = User.objects.create_user("cv-other@example.test", PASSWORD, email_verified=True)
        self.client = Client(enforce_csrf_checks=True)
        self.client.force_login(self.owner)

    def file(self, name="Synthetic CV.pdf", content=None, mime="application/pdf"):
        return SimpleUploadedFile(name, synthetic_pdf() if content is None else content, content_type=mime)

    def headers(self, client=None, version=None):
        client = client or self.client
        user_id = client.session.get(SESSION_KEY, "")
        row = ApplicantCV.objects.filter(user_id=user_id).first() if user_id else None
        return {"HTTP_X_CSRFTOKEN": client.get(reverse("accounts:csrf")).json()["csrfToken"],
                "HTTP_X_OPEN_CAREER_USER": str(user_id), "HTTP_X_OPEN_CAREER_CV": version if version is not None else str(row.version) if row else "none"}

    def upload(self, file=None, client=None, version=None, data=None, **overrides):
        client = client or self.client
        headers = self.headers(client, version)
        headers.update(overrides)
        body = encode_multipart("cv-boundary", data if data is not None else {"file": file or self.file()})
        return client.put(reverse("cvs:me"), body, content_type="multipart/form-data; boundary=cv-boundary", **headers)

    def remove(self, **overrides):
        headers = self.headers()
        headers.update(overrides)
        return self.client.delete(reverse("cvs:me"), **headers)

    def download(self, client=None, **overrides):
        client = client or self.client
        headers = self.headers(client)
        headers.pop("HTTP_X_CSRFTOKEN")
        headers.update(overrides)
        return client.get(reverse("cvs:download"), **headers)

    def files(self):
        return sorted(Path(self.private_dir.name).glob("*.pdf"))


@override_settings(**TEST_SETTINGS)
class CVTests(CVHelpers, TestCase):
    def test_blank_read_has_no_row_file_or_mail(self):
        response = self.client.get(reverse("cvs:me"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"user_id": self.owner.pk, "cv": None})
        self.assertIn("no-store", response["Cache-Control"])
        self.assertFalse(ApplicantCV.objects.exists())
        self.assertEqual(self.files(), [])
        self.assertEqual(len(mail.outbox), 0)

    def test_upload_and_attachment_download_preserve_exact_bytes_and_private_metadata(self):
        before = (self.owner.password, self.owner.email, self.owner.is_staff)
        response = self.upload()
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["user_id"], self.owner.pk)
        self.assertEqual(set(data["cv"]), {"id", "filename", "size", "uploaded_at"})
        self.assertEqual((data["cv"]["filename"], data["cv"]["size"]), ("Synthetic CV.pdf", len(synthetic_pdf())))
        row = ApplicantCV.objects.get(user=self.owner)
        self.assertNotEqual(row.version, row.storage_id)
        self.assertEqual(self.files(), [blob_path(row.storage_id)])
        self.assertEqual(blob_path(row.storage_id).stat().st_mode & 0o777, 0o600)
        result = self.download()
        self.assertEqual(result.status_code, 200)
        self.assertEqual(b"".join(result.streaming_content), synthetic_pdf())
        self.assertEqual(result["Content-Type"], "application/octet-stream")
        self.assertEqual(result["X-Content-Type-Options"], "nosniff")
        self.assertEqual(result["X-Frame-Options"], "DENY")
        self.assertTrue(result["Content-Disposition"].startswith("attachment;"))
        self.assertIn("no-store", result["Cache-Control"])
        self.owner.refresh_from_db()
        self.assertEqual(before, (self.owner.password, self.owner.email, self.owner.is_staff))
        result.close()

    def test_replace_generates_new_version_and_removes_previous_bytes_after_commit(self):
        self.upload()
        old = ApplicantCV.objects.get(user=self.owner)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.upload(self.file("Replacement.pdf"))
            self.assertTrue(blob_path(old.storage_id).exists())
        self.assertEqual(response.status_code, 200)
        new = ApplicantCV.objects.get(user=self.owner)
        self.assertNotEqual(old.version, new.version)
        self.assertNotEqual(old.storage_id, new.storage_id)
        self.assertEqual(self.files(), [blob_path(new.storage_id)])
        self.assertFalse(PendingCVDeletion.objects.exists())

    def test_stale_or_missing_version_never_replaces_or_deletes_current_cv(self):
        self.upload()
        original = self.client.get(reverse("cvs:me")).json()
        for version in ("none", "", str(uuid.uuid4())):
            response = self.upload(version=version)
            self.assertEqual(response.status_code, 409)
            self.assertEqual(response.json()["code"], "cv_conflict")
            self.assertEqual(self.remove(HTTP_X_OPEN_CAREER_CV=version).status_code, 409)
        self.assertEqual(self.client.get(reverse("cvs:me")).json(), original)
        self.assertEqual(len(self.files()), 1)

    def test_delete_commits_empty_metadata_and_cleans_only_current_owner_file(self):
        self.upload()
        other = Client(enforce_csrf_checks=True)
        other.force_login(self.other)
        self.upload(client=other)
        foreign = ApplicantCV.objects.get(user=self.other)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.remove()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"user_id": self.owner.pk, "cv": None})
        self.assertEqual(self.files(), [blob_path(foreign.storage_id)])
        self.assertEqual(self.remove().status_code, 409)

    def test_delete_rejects_unexpected_body_without_removing_data(self):
        self.upload()
        response = self.client.delete(reverse("cvs:me"), b'{}', content_type="application/json", **self.headers())
        self.assertEqual(response.status_code, 400)
        self.assertTrue(ApplicantCV.objects.filter(user=self.owner).exists())

    def test_owner_header_is_required_for_writes_and_download_even_after_cookie_switch(self):
        self.upload()
        for value in ("", str(self.other.pk), "01"):
            self.assertEqual(self.upload(HTTP_X_OPEN_CAREER_USER=value).status_code, 403)
            self.assertEqual(self.remove(HTTP_X_OPEN_CAREER_USER=value).status_code, 403)
            self.assertEqual(self.download(HTTP_X_OPEN_CAREER_USER=value).status_code, 403)
        self.client.force_login(self.other)
        self.assertEqual(self.upload(HTTP_X_OPEN_CAREER_USER=str(self.owner.pk)).status_code, 403)
        self.assertFalse(ApplicantCV.objects.filter(user=self.other).exists())
        self.assertEqual(len(self.files()), 1)

    def test_missing_unverified_inactive_and_password_changed_sessions_are_denied(self):
        anonymous = Client(enforce_csrf_checks=True)
        self.assertEqual(anonymous.get(reverse("cvs:me")).status_code, 403)
        self.assertEqual(self.upload(client=anonymous).status_code, 403)
        for field in ("email_verified", "is_active"):
            setattr(self.owner, field, False)
            self.owner.save(update_fields=[field])
            self.assertEqual(self.client.get(reverse("cvs:me")).status_code, 403)
            self.assertEqual(self.upload().status_code, 403)
            setattr(self.owner, field, True)
            self.owner.save(update_fields=[field])
            self.client.force_login(self.owner)
        self.owner.set_password("A different synthetic password 19!")
        self.owner.save(update_fields=["password"])
        self.assertEqual(self.client.get(reverse("cvs:me")).status_code, 403)
        self.assertFalse(ApplicantCV.objects.exists())

    def test_status_change_while_acquiring_owner_lock_denies_mutation(self):
        from .views import locked_owner
        def deactivate(request):
            User.objects.filter(pk=self.owner.pk).update(email_verified=False)
            return locked_owner(request)
        with patch("cvs.views.locked_owner", side_effect=deactivate):
            response = self.upload()
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.files(), [])

    def test_query_target_and_other_version_cannot_reveal_another_owner(self):
        self.upload()
        owner_version = str(ApplicantCV.objects.get(user=self.owner).version)
        self.client.force_login(self.other)
        response = self.client.get(reverse("cvs:me") + f"?user_id={self.owner.pk}")
        self.assertEqual(response.json(), {"user_id": self.other.pk, "cv": None})
        self.assertEqual(self.download(HTTP_X_OPEN_CAREER_CV=owner_version).status_code, 409)
        self.assertEqual(self.client.get(f"/api/v1/applicants/{self.owner.pk}/cv/").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/applicants/cvs/").status_code, 404)

    def test_bad_file_formats_are_rejected_without_erasing_existing_cv(self):
        self.upload()
        row = ApplicantCV.objects.get(user=self.owner)
        for file in (self.file("CV.exe"), self.file(content=b""), self.file(content=b"<html>not PDF</html>"),
                     self.file(content=b"%PDF-1.4\nno trailer"), self.file(content=b"junk\n" + synthetic_pdf()),
                     self.file(mime="text/html"), self.file(content=b"%PDF-9.9\n%%EOF")):
            with self.subTest(name=file.name, mime=file.content_type):
                response = self.upload(file)
                self.assertEqual(response.status_code, 400)
                self.assertIn("file", response.json())
        self.assertEqual(ApplicantCV.objects.get(user=self.owner).version, row.version)
        self.assertEqual(self.files(), [blob_path(row.storage_id)])

    def test_octet_stream_pdf_and_uppercase_extension_are_accepted(self):
        self.assertEqual(self.upload(self.file("UPPER.PDF", mime="application/octet-stream")).status_code, 201)

    def test_filename_is_sanitized_bounded_and_never_used_as_storage_path(self):
        response = self.upload(self.file('..\\folder\\<CV>:"  résumé.pdf'))
        self.assertEqual(response.status_code, 201)
        filename = response.json()["cv"]["filename"]
        self.assertRegex(filename, r"^[A-Za-z0-9 ._-]+\.pdf$")
        self.assertNotIn("folder", filename)
        response = self.upload(self.file("a" * 200 + ".pdf"))
        self.assertEqual(response.status_code, 200)
        self.assertLessEqual(len(response.json()["cv"]["filename"]), 120)
        self.assertTrue(all(path.name != filename for path in self.files()))

    def test_exact_size_limit_is_allowed_and_larger_file_is_413(self):
        data = b"%PDF-1.4\n" + b" " * (MAX_CV_BYTES - 15) + b"%%EOF\n"
        self.assertEqual(len(data), MAX_CV_BYTES)
        self.assertEqual(self.upload(self.file(content=data)).status_code, 201)
        response = self.upload(self.file(content=data + b" "))
        self.assertEqual(response.status_code, 413)
        self.assertEqual(response.json()["code"], "cv_too_large")
        self.assertEqual(ApplicantCV.objects.get(user=self.owner).size, MAX_CV_BYTES)

    def test_request_envelope_limit_is_413_before_persistent_storage(self):
        response = self.upload(self.file(content=b"x" * (MAX_BODY_BYTES + 1)))
        self.assertEqual(response.status_code, 413)
        self.assertEqual(self.files(), [])

    def test_stream_limit_counts_actual_bytes_independent_of_declared_length(self):
        stream = BoundedStream(io.BytesIO(b"x" * (MAX_BODY_BYTES + 20)))
        with self.assertRaises(CVTooLarge):
            while stream.read(65536):
                pass
        self.assertEqual(stream.total, MAX_BODY_BYTES + 1)

    def test_multiple_files_duplicates_missing_or_unknown_fields_are_rejected(self):
        for data in ({}, {"other": self.file()}, {"file": self.file(), "user_id": str(self.other.pk)},
                     {"file": [self.file(), self.file()]}, {"file": "not a file"}, {"file": [self.file(), "extra"]}):
            self.assertEqual(self.upload(data=data).status_code, 400)
        self.assertEqual(self.files(), [])
        self.assertFalse(ApplicantCV.objects.exists())

    def test_nonmultipart_and_unsupported_methods_are_rejected(self):
        response = self.client.put(reverse("cvs:me"), b'{}', content_type="application/json", **self.headers())
        self.assertEqual(response.status_code, 415)
        self.assertEqual(self.client.post(reverse("cvs:me"), **self.headers()).status_code, 405)
        self.assertEqual(self.client.patch(reverse("cvs:me"), **self.headers()).status_code, 405)
        self.assertEqual(self.client.put(reverse("cvs:download"), **self.headers()).status_code, 405)

    def test_missing_and_wrong_origin_csrf_are_uncached_403(self):
        self.assertEqual(self.upload(HTTP_X_CSRFTOKEN="").status_code, 403)
        response = self.upload(HTTP_ORIGIN="https://untrusted.example.test")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json(), {"detail": "CSRF verification failed."})
        self.assertIn("no-store", response["Cache-Control"])
        self.assertEqual(self.files(), [])

    def test_download_rejects_stale_version_and_missing_or_truncated_storage(self):
        self.upload()
        self.assertEqual(self.download(HTTP_X_OPEN_CAREER_CV="").status_code, 409)
        path = self.files()[0]
        path.write_bytes(b"short")
        response = self.download()
        self.assertEqual(response.status_code, 503)
        self.assertNotIn(str(path), response.content.decode())
        path.unlink()
        self.assertEqual(self.download().status_code, 503)

    def test_failed_storage_write_preserves_existing_cv(self):
        self.upload()
        row = ApplicantCV.objects.get(user=self.owner)
        with patch("cvs.views.write_blob", side_effect=OSError("private path must not leak")):
            response = self.upload()
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["code"], "cv_unavailable")
        self.assertNotIn("private path", response.content.decode())
        self.assertEqual(ApplicantCV.objects.get(user=self.owner).version, row.version)
        self.assertEqual(self.files(), [blob_path(row.storage_id)])

    def test_failed_database_save_rolls_back_new_file_and_preserves_previous(self):
        self.upload()
        original = ApplicantCV.objects.get(user=self.owner)
        with patch.object(ApplicantCV, "save", side_effect=DatabaseError("private detail")):
            response = self.upload()
        self.assertEqual(response.status_code, 503)
        self.assertEqual(ApplicantCV.objects.get(user=self.owner).version, original.version)
        self.assertEqual(self.files(), [blob_path(original.storage_id)])
        self.assertFalse(PendingCVDeletion.objects.exists())

    def test_failed_delete_cleanup_is_durable_and_retried_by_scoped_command(self):
        self.upload()
        row = ApplicantCV.objects.get(user=self.owner)
        with patch("cvs.storage.delete_blob", side_effect=OSError("busy")):
            with self.captureOnCommitCallbacks(execute=True):
                self.assertEqual(self.remove().status_code, 200)
        self.assertFalse(ApplicantCV.objects.filter(user=self.owner).exists())
        self.assertTrue(PendingCVDeletion.objects.filter(storage_id=row.storage_id).exists())
        self.assertTrue(blob_path(row.storage_id).exists())
        self.assertEqual(self.download().status_code, 409)
        call_command("clean_cv_files", stdout=io.StringIO())
        self.assertEqual(self.files(), [])
        self.assertFalse(PendingCVDeletion.objects.exists())

    def test_account_delete_queues_only_its_own_file(self):
        self.upload()
        with self.captureOnCommitCallbacks(execute=True):
            self.owner.delete()
        self.assertFalse(ApplicantCV.objects.exists())
        self.assertFalse(PendingCVDeletion.objects.exists())
        self.assertEqual(self.files(), [])

    def test_transaction_rollback_does_not_delete_current_file(self):
        self.upload()
        original = ApplicantCV.objects.get(user=self.owner)
        try:
            with transaction.atomic():
                original.delete()
                raise ValueError("intentional rollback")
        except ValueError:
            pass
        self.assertTrue(ApplicantCV.objects.filter(user=self.owner).exists())
        self.assertEqual(len(self.files()), 1)
        self.assertFalse(PendingCVDeletion.objects.exists())

    def test_cleanup_refuses_a_key_still_referenced_by_current_cv(self):
        self.upload()
        row = ApplicantCV.objects.get(user=self.owner)
        PendingCVDeletion.objects.create(storage_id=row.storage_id)
        self.assertFalse(clean_pending(row.storage_id))
        self.assertTrue(blob_path(row.storage_id).exists())


@override_settings(**TEST_SETTINGS)
class CVConcurrencyTests(CVHelpers, TransactionTestCase):
    def test_two_first_uploads_with_same_empty_precondition_accept_only_one(self):
        second = Client(enforce_csrf_checks=True)
        second.force_login(self.owner)

        def save(client, name):
            try:
                return self.upload(self.file(name), client=client, version="none").status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda args: save(*args), [(self.client, "One.pdf"), (second, "Two.pdf")]))
        self.assertEqual(sorted(results), [201, 409])
        self.assertEqual(ApplicantCV.objects.count(), 1)
        self.assertEqual(len(self.files()), 1)
