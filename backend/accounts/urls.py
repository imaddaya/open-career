from django.urls import path

from . import views


app_name = "accounts"
urlpatterns = [
    path("auth/csrf/", views.csrf_token, name="csrf"),
    path("auth/register/", views.register, name="register"),
    path("auth/login/", views.sign_in, name="login"),
    path("auth/logout/", views.sign_out, name="logout"),
    path("auth/verify-email/", views.verify_email, name="verify_email"),
    path("auth/resend-email/", views.resend_email, name="resend_email"),
    path("auth/forgot-password/", views.forgot_password, name="forgot_password"),
    path("auth/reset-password/", views.reset_password, name="reset_password"),
    path("accounts/login-email-code/", views.login_email_code_setting, name="login_email_code_setting"),
    path("accounts/me/", views.MeView.as_view(), name="me"),
]
