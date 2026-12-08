import json

from django.contrib.auth import authenticate, login, logout
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.http import HttpResponse, JsonResponse
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.debug import sensitive_variables
from django.views.decorators.http import require_GET, require_POST
from rest_framework.views import APIView
from rest_framework.permissions import BasePermission, IsAuthenticated

from . import verification
from .serializers import (
    ForgotPasswordSerializer, LoginCodeSettingSerializer, LoginSerializer, RegistrationSerializer, ResetPasswordSerializer,
    ResendSerializer, UserSerializer, VerificationSerializer,
)


def parse_body(request):
    if request.content_type != "application/json":
        return None, JsonResponse({"detail": "Use application/json."}, status=415)
    try:
        return json.loads(request.body), None
    except (ValueError, UnicodeDecodeError):
        return None, JsonResponse({"detail": "Invalid JSON."}, status=400)


def verification_error(error):
    body = {"detail": error.detail, "code": error.code}
    if error.retry_after is not None:
        body["retry_after"] = error.retry_after
    response = JsonResponse(body, status=error.status)
    if error.retry_after is not None:
        response["Retry-After"] = str(error.retry_after)
    return response


@never_cache
@ensure_csrf_cookie
@require_GET
def csrf_token(request):
    return JsonResponse({"csrfToken": get_token(request)})


@never_cache
@csrf_protect
@require_POST
@sensitive_variables("payload", "serializer")
def register(request):
    payload, error = parse_body(request)
    if error is not None:
        return error
    serializer = RegistrationSerializer(data=payload)
    if not serializer.is_valid():
        return JsonResponse(serializer.errors, status=400)
    try:
        challenge = verification.issue_signup(request, serializer.validated_data)
    except verification.VerificationError as failure:
        return verification_error(failure)
    except IntegrityError:
        # A concurrent request can pass validation before the unique insert.
        return JsonResponse({"email": ["Unable to register with this email."]}, status=400)
    return JsonResponse({"verification": challenge}, status=201)


@never_cache
@csrf_protect
@require_POST
@sensitive_variables("payload", "serializer", "user")
def sign_in(request):
    payload, error = parse_body(request)
    if error is not None:
        return error
    serializer = LoginSerializer(data=payload)
    if not serializer.is_valid():
        return JsonResponse(serializer.errors, status=400)
    try:
        verification.password_budget(request, serializer.validated_data["email"])
    except verification.VerificationError as failure:
        return verification_error(failure)
    user = authenticate(request, **serializer.validated_data)
    if user is None:
        return JsonResponse({"detail": "Invalid email or password."}, status=400)
    if not user.email_verified or user.login_email_code_enabled:
        # Do not retain an older signed-in identity during a new login challenge.
        logout(request)
        try:
            challenge = verification.issue_user_challenge(request, user)
        except verification.VerificationError as failure:
            return verification_error(failure)
        return JsonResponse({"verification": challenge}, status=202)
    login(request, user)
    # Django rotates the CSRF secret on login; return a fresh token to the client.
    return JsonResponse({"user": UserSerializer(user).data, "csrfToken": get_token(request)})


@never_cache
@csrf_protect
@require_POST
def sign_out(request):
    logout(request)
    return HttpResponse(status=204)


@never_cache
@csrf_protect
@require_POST
@sensitive_variables()
def verify_email(request):
    payload, error = parse_body(request)
    if error is not None:
        return error
    serializer = VerificationSerializer(data=payload)
    if not serializer.is_valid():
        return JsonResponse(serializer.errors, status=400)
    try:
        purpose, user = verification.verify(request, **serializer.validated_data)
    except verification.VerificationError as failure:
        return verification_error(failure)
    except IntegrityError:
        return verification_error(verification.VerificationError())
    body = {"verified": True, "purpose": purpose}
    if purpose == "login":
        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        body.update(user=UserSerializer(user).data, csrfToken=get_token(request))
    elif purpose == "login_setting":
        body["user"] = UserSerializer(user).data
    return JsonResponse(body)


@never_cache
@csrf_protect
@require_POST
@sensitive_variables()
def resend_email(request):
    payload, error = parse_body(request)
    if error is not None:
        return error
    serializer = ResendSerializer(data=payload)
    if not serializer.is_valid():
        return JsonResponse(serializer.errors, status=400)
    try:
        challenge = verification.resend(request, **serializer.validated_data)
    except verification.VerificationError as failure:
        return verification_error(failure)
    return JsonResponse({"verification": challenge}, status=202)


@never_cache
@csrf_protect
@require_POST
@sensitive_variables()
def login_email_code_setting(request):
    if not request.user.is_authenticated or not request.user.email_verified:
        return JsonResponse({"detail": "Sign in with a verified account first."}, status=403)
    payload, error = parse_body(request)
    if error is not None:
        return error
    serializer = LoginCodeSettingSerializer(data=payload)
    if not serializer.is_valid():
        return JsonResponse(serializer.errors, status=400)
    try:
        verification.password_budget(request, request.user.email)
        if not request.user.check_password(serializer.validated_data["password"]):
            return JsonResponse({"detail": "Invalid password."}, status=400)
        challenge = verification.issue_user_challenge(
            request, request.user, "login_setting", serializer.validated_data["enabled"]
        )
    except verification.VerificationError as failure:
        return verification_error(failure)
    return JsonResponse({"verification": challenge}, status=202)


@never_cache
@csrf_protect
@require_POST
@sensitive_variables()
def forgot_password(request):
    payload, error = parse_body(request)
    if error is not None:
        return error
    serializer = ForgotPasswordSerializer(data=payload)
    if not serializer.is_valid():
        return JsonResponse(serializer.errors, status=400)
    try:
        challenge = verification.issue_password_reset(request, serializer.validated_data["email"])
    except verification.VerificationError as failure:
        return verification_error(failure)
    return JsonResponse({"verification": challenge}, status=202)


@never_cache
@csrf_protect
@require_POST
@sensitive_variables()
def reset_password(request):
    payload, error = parse_body(request)
    if error is not None:
        return error
    serializer = ResetPasswordSerializer(data=payload)
    if not serializer.is_valid():
        return JsonResponse(serializer.errors, status=400)
    try:
        _, user = verification.verify(request, **serializer.validated_data)
    except verification.VerificationError as failure:
        return verification_error(failure)
    except ValidationError as failure:
        return JsonResponse({"password": failure.messages}, status=400)
    logout(request)
    return JsonResponse({"reset": True, "notification_sent": verification.notify_password_reset(user.email)})


@never_cache
def csrf_failure(request, reason=""):
    return JsonResponse({"detail": "CSRF verification failed."}, status=403)


@method_decorator(never_cache, name="dispatch")
class MeView(APIView):
    class VerifiedEmail(BasePermission):
        def has_permission(self, request, view):
            return bool(request.user.is_authenticated and request.user.email_verified)

    permission_classes = [IsAuthenticated, VerifiedEmail]

    def get(self, request):
        return JsonResponse({"user": UserSerializer(request.user).data})
