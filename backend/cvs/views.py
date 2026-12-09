import re
import uuid

from django.contrib.auth import get_user_model
from django.db import DatabaseError, transaction
from django.http import FileResponse
from django.utils.crypto import constant_time_compare
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsVerifiedPersonalAccount
from .models import ApplicantCV
from .parsers import CVMultiPartParser, CVTooLarge, MAX_CV_BYTES
from .storage import blob_path, delete_blob, queue_deletion, write_blob


class CVConflict(APIException):
    status_code = 409
    default_detail = {"detail": "Your CV changed. Refresh before trying again.", "code": "cv_conflict"}


class CVUnavailable(APIException):
    status_code = 503
    default_detail = {"detail": "The CV service is unavailable. Please try again.", "code": "cv_unavailable"}


def representation(user_id, cv):
    return {"user_id": user_id, "cv": None if cv is None else {
        "id": str(cv.version), "filename": cv.filename, "size": cv.size,
        "uploaded_at": cv.uploaded_at.isoformat(),
    }}


def expected_owner(request):
    if request.headers.get("X-Open-Career-User") != str(request.user.pk):
        raise PermissionDenied("Your account changed or could not be confirmed. Sign in again before continuing.")


def expected_version(request, cv):
    if request.headers.get("X-Open-Career-CV") != (str(cv.version) if cv else "none"):
        raise CVConflict()


def locked_owner(request):
    owner = get_user_model().objects.select_for_update().filter(pk=request.user.pk, is_active=True, email_verified=True).first()
    if owner is None or not constant_time_compare(owner.password, request.user.password):
        raise PermissionDenied("Sign in with a verified account first.")
    return owner


def validate_upload(request):
    data = request.data
    if set(data.keys()) != {"file"} or len(request.FILES.getlist("file")) != 1 or len(data.getlist("file")) != 1:
        raise ValidationError({"file": ["Choose exactly one PDF file and no additional fields."]})
    upload = request.FILES["file"]
    if not 0 < upload.size <= MAX_CV_BYTES:
        if upload.size > MAX_CV_BYTES:
            raise CVTooLarge()
        raise ValidationError({"file": ["Choose a nonempty PDF file."]})
    name = upload.name.replace("\\", "/").split("/")[-1]
    if not name.lower().endswith(".pdf") or upload.content_type not in {"application/pdf", "application/octet-stream"}:
        raise ValidationError({"file": ["Choose a PDF file."]})
    upload.seek(0)
    header = upload.read(9)
    upload.seek(max(0, upload.size - 1024))
    tail = upload.read()
    upload.seek(0)
    if not re.match(rb"%PDF-(?:1\.[0-7]|2\.0)[\r\n]", header) or not tail.rstrip().endswith(b"%%EOF"):
        raise ValidationError({"file": ["The file does not have the expected PDF format. Export it as PDF and try again."]})
    stem = re.sub(r"[^A-Za-z0-9 ._-]", "_", name[:-4]).strip(" .")[:116].rstrip(" .")
    return upload, (stem or "CV") + ".pdf"


@method_decorator(never_cache, name="dispatch")
@method_decorator(csrf_protect, name="dispatch")
class OwnCVView(APIView):
    permission_classes = [IsAuthenticated, IsVerifiedPersonalAccount]
    parser_classes = [CVMultiPartParser]
    http_method_names = ["get", "put", "delete", "head", "options"]

    def get(self, request):
        return Response(representation(request.user.pk, ApplicantCV.objects.filter(user=request.user).first()))

    def put(self, request):
        expected_owner(request)
        upload, filename = validate_upload(request)
        new_storage_id = None
        try:
            with transaction.atomic():
                owner = locked_owner(request)
                cv = ApplicantCV.objects.filter(user=owner).first()
                expected_version(request, cv)
                is_new = cv is None
                old_storage_id = cv.storage_id if cv else None
                new_storage_id = write_blob(upload)
                cv = cv or ApplicantCV(user=owner)
                cv.version, cv.storage_id = uuid.uuid4(), new_storage_id
                cv.filename, cv.size = filename, upload.size
                cv.save()
                if old_storage_id:
                    queue_deletion(old_storage_id)
            return Response(representation(owner.pk, cv), status=201 if is_new else 200)
        except Exception as error:
            if new_storage_id:
                try:
                    delete_blob(new_storage_id)
                except OSError:
                    queue_deletion(new_storage_id)
            if isinstance(error, (OSError, DatabaseError)):
                raise CVUnavailable() from error
            raise

    def delete(self, request):
        expected_owner(request)
        if request.META.get("CONTENT_LENGTH", "0") not in {"", "0"}:
            raise ValidationError({"detail": "Send no body when deleting a CV."})
        try:
            with transaction.atomic():
                owner = locked_owner(request)
                cv = ApplicantCV.objects.filter(user=owner).first()
                expected_version(request, cv)
                if cv is None:
                    raise CVConflict()
                cv.delete()  # signal queues the file within this transaction
            return Response(representation(owner.pk, None))
        except (OSError, DatabaseError) as error:
            raise CVUnavailable() from error


@method_decorator(never_cache, name="dispatch")
class DownloadCVView(APIView):
    permission_classes = [IsAuthenticated, IsVerifiedPersonalAccount]
    http_method_names = ["get", "head", "options"]

    def get(self, request):
        expected_owner(request)
        try:
            with transaction.atomic():
                owner = locked_owner(request)
                cv = ApplicantCV.objects.filter(user=owner).first()
                expected_version(request, cv)
                if cv is None:
                    raise CVConflict()
                source = blob_path(cv.storage_id).open("rb")
                # Catch damaged/truncated storage instead of announcing a
                # successful empty download; content is never rendered here.
                if source.seek(0, 2) != cv.size:
                    source.close()
                    raise CVUnavailable()
                source.seek(0)
            response = FileResponse(source, as_attachment=True, filename=cv.filename, content_type="application/octet-stream")
            response["X-Content-Type-Options"] = "nosniff"
            response["Content-Security-Policy"] = "default-src 'none'; sandbox"
            return response
        except (OSError, DatabaseError) as error:
            raise CVUnavailable() from error
