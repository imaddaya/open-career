from django.core.files.uploadhandler import TemporaryFileUploadHandler
from django.core.exceptions import RequestDataTooBig, TooManyFieldsSent, TooManyFilesSent
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.parsers import MultiPartParser


MAX_CV_BYTES = 5 * 1024 * 1024
MAX_BODY_BYTES = MAX_CV_BYTES + 64 * 1024


class CVTooLarge(APIException):
    status_code = 413
    default_detail = {"detail": "Use a PDF no larger than 5 MiB.", "code": "cv_too_large"}


class BoundedStream:
    def __init__(self, stream):
        self.stream = stream
        self.total = 0

    def read(self, size=-1):
        remaining = MAX_BODY_BYTES + 1 - self.total
        data = self.stream.read(min(size, remaining) if size >= 0 else remaining)
        self.total += len(data)
        if self.total > MAX_BODY_BYTES:
            raise CVTooLarge()
        return data

    def readline(self, size=-1):
        # Django's multipart parser consumes read(); keep the wrapper bounded
        # for callers which inspect lines too.
        result = bytearray()
        while size < 0 or len(result) < size:
            value = self.read(1)
            if not value:
                break
            result.extend(value)
            if value == b"\n":
                break
        return bytes(result)


class CVMultiPartParser(MultiPartParser):
    def parse(self, stream, media_type=None, parser_context=None):
        request = parser_context["request"]
        try:
            length = int(request.META.get("CONTENT_LENGTH", "0"))
        except (ValueError, TypeError):
            length = 0
        if length > MAX_BODY_BYTES:
            raise CVTooLarge()
        # Temporary files stay in the container's bounded /tmp, never in the
        # persistent CV volume until validation and owner/version checks pass.
        handler = TemporaryFileUploadHandler(request._request)
        request._request.upload_handlers = [handler]
        try:
            return super().parse(BoundedStream(stream), media_type, parser_context)
        except (RequestDataTooBig, TooManyFieldsSent, TooManyFilesSent) as error:
            if getattr(handler, "file", None):
                handler.file.close()
            raise ValidationError({"file": ["Choose exactly one PDF file and no additional fields."]}) from error
        except Exception:
            if getattr(handler, "file", None):
                handler.file.close()
            raise
