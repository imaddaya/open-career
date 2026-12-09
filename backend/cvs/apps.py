from django.apps import AppConfig


class CvsConfig(AppConfig):
    name = "cvs"

    def ready(self):
        from . import signals  # noqa: F401
