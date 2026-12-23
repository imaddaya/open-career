from decimal import Decimal, InvalidOperation
from collections.abc import Mapping

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import JSONParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsVerifiedPersonalAccount
from .models import Application, Job


class JobSerializer(serializers.ModelSerializer):
    class Meta:
        model = Job
        fields = ["id", "title", "company", "company_location", "location", "arrangement", "eligible_countries", "time_zones", "required_skills", "optional_skills", "description", "salary_min", "salary_max", "currency", "pay_period", "salary_source", "source_url", "source_id", "published_at", "closes_at", "active", "is_demo"]


class ApplicationSerializer(serializers.ModelSerializer):
    job = JobSerializer(read_only=True)
    class Meta:
        model = Application
        fields = ["id", "job", "stage", "notes", "version", "updated_at"]


class Change(serializers.Serializer):
    version = serializers.IntegerField(min_value=1)
    stage = serializers.ChoiceField(choices=Application.STAGES, required=False)
    notes = serializers.CharField(max_length=2000, allow_blank=True, required=False)

    def to_internal_value(self, data):
        if not isinstance(data, Mapping):
            raise ValidationError({"non_field_errors": ["Supply a JSON object."]})
        if set(data) - set(self.fields):
            raise ValidationError({"non_field_errors": ["Unknown fields are not accepted."]})
        return super().to_internal_value(data)


def active_jobs():
    return Job.objects.filter(active=True).filter(Q(closes_at__isnull=True) | Q(closes_at__gt=timezone.now()))


def owner_lock(request):
    if request.headers.get("X-Open-Career-User") != str(request.user.pk):
        raise PermissionDenied("Your account changed. Sign in again before saving.")
    owner = get_user_model().objects.select_for_update().filter(pk=request.user.pk, is_active=True, email_verified=True).first()
    if owner is None or owner.password != request.user.password:
        raise PermissionDenied("Sign in with a verified account first.")
    return owner


@method_decorator(never_cache, name="dispatch")
@method_decorator(csrf_protect, name="dispatch")
class PrivateView(APIView):
    permission_classes = [IsVerifiedPersonalAccount]
    parser_classes = [JSONParser]


class JobsView(PrivateView):
    http_method_names = ["get", "head", "options"]

    def get(self, request):
        jobs = active_jobs()
        for field in ("q", "location", "arrangement", "currency"):
            if len(request.query_params.get(field, "")) > 180:
                raise ValidationError("Filter is too long.")
        if query := request.query_params.get("q", "").strip():
            jobs = jobs.filter(Q(title__icontains=query) | Q(company__icontains=query) | Q(description__icontains=query))
        if location := request.query_params.get("location", "").strip():
            jobs = jobs.filter(location__icontains=location)
        if arrangement := request.query_params.get("arrangement", ""):
            if arrangement not in ("onsite", "hybrid", "remote"):
                raise ValidationError("Unknown work arrangement.")
            jobs = jobs.filter(arrangement=arrangement)
        currency = request.query_params.get("currency", "").upper()
        period = request.query_params.get("pay_period", "")
        if currency:
            if len(currency) != 3 or not currency.isalpha():
                raise ValidationError("Use a three-letter currency.")
            jobs = jobs.filter(currency=currency)
        if period:
            if period not in ("hour", "month", "year"):
                raise ValidationError("Unknown pay period.")
            jobs = jobs.filter(pay_period=period)
        if minimum := request.query_params.get("minimum_salary", ""):
            try:
                amount = Decimal(minimum)
                if not amount.is_finite() or amount < 0 or amount > Decimal("9999999999.99") or not currency or not period:
                    raise ValueError
            except (InvalidOperation, ValueError):
                raise ValidationError("Minimum salary needs a finite amount, currency and pay period.")
            jobs = jobs.filter(salary_min__gte=amount)
        try:
            page = int(request.query_params.get("page", "1"))
            if page < 1 or page > 100000:
                raise ValueError
        except ValueError:
            raise ValidationError("Use a positive page number.")
        return Response({"count": jobs.count(), "page": page, "results": JobSerializer(jobs[(page-1)*20:page*20], many=True).data})


class ApplicationsView(PrivateView):
    http_method_names = ["get", "post", "head", "options"]

    def get(self, request):
        return Response({"user_id": request.user.pk, "applications": ApplicationSerializer(Application.objects.filter(user=request.user).select_related("job"), many=True).data})

    def post(self, request):
        if not isinstance(request.data, Mapping) or set(request.data) != {"job_id"} or not isinstance(request.data.get("job_id"), int) or isinstance(request.data["job_id"], bool):
            raise ValidationError("Supply only a numeric job_id.")
        with transaction.atomic():
            owner = owner_lock(request)
            job = get_object_or_404(active_jobs(), pk=request.data["job_id"])
            application, created = Application.objects.get_or_create(user=owner, job=job)
        return Response({"user_id": owner.pk, "application": ApplicationSerializer(application).data}, status=201 if created else 200)


class ApplicationView(PrivateView):
    http_method_names = ["patch", "delete", "options"]

    def change(self, request, pk, remove=False):
        data = Change(data=request.data)
        data.is_valid(raise_exception=True)
        with transaction.atomic():
            owner = owner_lock(request)
            item = get_object_or_404(Application.objects.select_for_update(), pk=pk, user=owner)
            if item.version != data.validated_data["version"]:
                return Response({"detail": "This application changed. Reload before saving."}, status=409)
            if remove:
                item.delete()
                return Response(status=204)
            for field in ("stage", "notes"):
                if field in data.validated_data:
                    setattr(item, field, data.validated_data[field])
            item.version += 1
            item.save()
        return Response({"user_id": owner.pk, "application": ApplicationSerializer(item).data})

    def patch(self, request, pk):
        return self.change(request, pk)

    def delete(self, request, pk):
        return self.change(request, pk, remove=True)
