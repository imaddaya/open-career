from rest_framework.permissions import BasePermission


class IsVerifiedPersonalAccount(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.is_active and request.user.email_verified)
