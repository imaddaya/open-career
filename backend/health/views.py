"""Liveness checks the process; readiness also checks the database connection."""

from django.db import DatabaseError, connection
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET


@never_cache
@require_GET
def live(request):
    return JsonResponse({"status": "ok"})


@never_cache
@require_GET
def ready(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            available = cursor.fetchone() == (1,)
    except DatabaseError:
        available = False

    if not available:
        # Never expose connection strings, credentials, or driver error messages.
        return JsonResponse({"status": "unavailable"}, status=503)
    return JsonResponse({"status": "ready"})
