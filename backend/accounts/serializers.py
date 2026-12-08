from collections.abc import Mapping

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers


User = get_user_model()


class StrictSerializer(serializers.Serializer):
    def to_internal_value(self, data):
        if not isinstance(data, Mapping):
            raise serializers.ValidationError({"detail": "Expected a JSON object."})
        if set(data) - set(self.fields):
            raise serializers.ValidationError({"detail": "Unexpected input fields."})
        return super().to_internal_value(data)


class RegistrationSerializer(StrictSerializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)

    def validate_email(self, value):
        return User.objects.normalize_email(value)

    def validate(self, attrs):
        candidate = User(
            email=attrs["email"],
            first_name=attrs.get("first_name", ""),
            last_name=attrs.get("last_name", ""),
        )
        try:
            validate_password(attrs["password"], candidate)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages}) from error
        return attrs


class LoginSerializer(StrictSerializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)

    def validate_email(self, value):
        return User.objects.normalize_email(value)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "first_name", "last_name", "email_verified", "login_email_code_enabled")
        read_only_fields = fields


class EmailCodeField(serializers.RegexField):
    def to_internal_value(self, data):
        if not isinstance(data, str):
            raise serializers.ValidationError("Use a six-digit string, preserving leading zeros.")
        return super().to_internal_value(data)


class VerificationSerializer(StrictSerializer):
    verification_id = serializers.UUIDField()
    code = EmailCodeField(r"\A[0-9]{6}\Z", trim_whitespace=False, write_only=True)


class ResendSerializer(StrictSerializer):
    verification_id = serializers.UUIDField()


class BooleanFlag(serializers.BooleanField):
    def to_internal_value(self, data):
        if type(data) is not bool:
            raise serializers.ValidationError("Use a JSON boolean.")
        return super().to_internal_value(data)


class LoginCodeSettingSerializer(StrictSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)
    enabled = BooleanFlag()


class ForgotPasswordSerializer(StrictSerializer):
    email = serializers.EmailField(max_length=254)

    def validate_email(self, value):
        return User.objects.normalize_email(value)


class ResetPasswordSerializer(VerificationSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False, min_length=15, max_length=128)
