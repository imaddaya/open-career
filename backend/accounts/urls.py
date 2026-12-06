from django.urls import path

from . import views


app_name = "accounts"
urlpatterns = [
    path("auth/csrf/", views.csrf_token, name="csrf"),
    path("auth/register/", views.register, name="register"),
    path("auth/login/", views.sign_in, name="login"),
    path("auth/logout/", views.sign_out, name="logout"),
    path("accounts/me/", views.MeView.as_view(), name="me"),
]
