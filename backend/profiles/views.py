from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils.crypto import constant_time_compare
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsVerifiedPersonalAccount
from .models import ApplicantProfile
from .serializers import ProfileSerializer, ProfileWriteSerializer


@method_decorator(never_cache, name="dispatch")
@method_decorator(csrf_protect, name="dispatch")
class OwnProfileView(APIView):
    permission_classes = [IsAuthenticated, IsVerifiedPersonalAccount]
    parser_classes = [JSONParser]
    http_method_names = ["get", "patch", "head", "options"]

    def get(self, request):
        profile = ApplicantProfile.objects.filter(user_id=request.user.pk).first()
        if profile is None:
            profile = ApplicantProfile(user=request.user)
        return Response({"profile": ProfileSerializer(profile).data})

    def patch(self, request):
        # An edit opened as A must not silently write B if another tab changes
        # session cookies between the client's identity check and this request.
        if request.headers.get("X-Open-Career-User") != str(request.user.pk):
            raise PermissionDenied("Your account changed or could not be confirmed. Sign in again before saving.")
        serializer = ProfileWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            # Lock the owner even when no profile exists yet. Concurrent first
            # saves then serialize and preserve fields absent from each PATCH.
            owner = get_user_model().objects.select_for_update().filter(
                pk=request.user.pk, is_active=True, email_verified=True,
            ).first()
            if owner is None or not constant_time_compare(owner.password, request.user.password):
                raise PermissionDenied("Sign in with a verified account first.")
            profile, _ = ApplicantProfile.objects.get_or_create(user=owner)
            for field, value in serializer.validated_data.items():
                setattr(profile, field, value)
            profile.save(update_fields=[*serializer.validated_data, "updated_at"])
        return Response({"profile": ProfileSerializer(profile).data})
