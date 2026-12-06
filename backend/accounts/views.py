import json

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.db import IntegrityError, transaction
from django.http import HttpResponse, JsonResponse
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.debug import sensitive_variables
from django.views.decorators.http import require_GET, require_POST
from rest_framework.views import APIView

from .serializers import LoginSerializer, RegistrationSerializer, UserSerializer


def parse_body(request):
    if request.content_type != "application/json":
        return None, JsonResponse({"detail": "Use application/json."}, status=415)
    try:
        return json.loads(request.body), None
    except (ValueError, UnicodeDecodeError):
        return None, JsonResponse({"detail": "Invalid JSON."}, status=400)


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
        with transaction.atomic():
            user = get_user_model().objects.create_user(**serializer.validated_data)
    except IntegrityError:
        # A concurrent request can pass validation before the unique insert.
        return JsonResponse({"email": ["Unable to register with this email."]}, status=400)
    return JsonResponse({"user": UserSerializer(user).data}, status=201)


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
    user = authenticate(request, **serializer.validated_data)
    if user is None:
        return JsonResponse({"detail": "Invalid email or password."}, status=400)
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
def csrf_failure(request, reason=""):
    return JsonResponse({"detail": "CSRF verification failed."}, status=403)


@method_decorator(never_cache, name="dispatch")
class MeView(APIView):
    def get(self, request):
        return JsonResponse({"user": UserSerializer(request.user).data})
