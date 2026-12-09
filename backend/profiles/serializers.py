from urllib.parse import urlsplit

from django.core.validators import URLValidator
from rest_framework import serializers

from accounts.serializers import StrictSerializer
from .models import ApplicantProfile


class ProfileTextField(serializers.CharField):
    def to_internal_value(self, data):
        if not isinstance(data, str):
            raise serializers.ValidationError("Use a text value.")
        return super().to_internal_value(data)


class ProfileWriteSerializer(StrictSerializer):
    headline = ProfileTextField(max_length=160, required=False, allow_blank=True)
    location = ProfileTextField(max_length=160, required=False, allow_blank=True)
    about = ProfileTextField(max_length=2000, required=False, allow_blank=True)
    portfolio_url = ProfileTextField(max_length=2048, required=False, allow_blank=True, validators=[URLValidator(schemes=["http", "https"])])
    github_url = ProfileTextField(max_length=2048, required=False, allow_blank=True, validators=[URLValidator(schemes=["https"])])

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError({"detail": "Provide at least one profile field."})
        return attrs

    def _web_link(self, value, github=False):
        if not value:
            return value
        if "\\" in value:
            raise serializers.ValidationError("Use a web URL without backslashes.")
        try:
            parsed = urlsplit(value)
        except ValueError as error:
            raise serializers.ValidationError("Enter a valid web URL.") from error
        if parsed.username is not None or parsed.password is not None:
            raise serializers.ValidationError("Use a URL without a username or password.")
        if github and parsed.hostname not in {"github.com", "www.github.com"}:
            raise serializers.ValidationError("Use an HTTPS URL on github.com.")
        return value

    def validate_portfolio_url(self, value):
        return self._web_link(value)

    def validate_github_url(self, value):
        return self._web_link(value, github=True)


class ProfileSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = ApplicantProfile
        fields = ("user_id", "headline", "location", "about", "portfolio_url", "github_url", "updated_at")
        read_only_fields = fields
