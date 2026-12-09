from django.urls import path

from .views import OwnProfileView


app_name = "profiles"
urlpatterns = [path("me/", OwnProfileView.as_view(), name="me")]
