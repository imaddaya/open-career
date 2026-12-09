from django.urls import path

from .views import DownloadCVView, OwnCVView


app_name = "cvs"
urlpatterns = [
    path("me/cv/", OwnCVView.as_view(), name="me"),
    path("me/cv/download/", DownloadCVView.as_view(), name="download"),
]
