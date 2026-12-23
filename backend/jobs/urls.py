from django.urls import path
from .views import ApplicationView, ApplicationsView, JobsView

app_name = "jobs"
urlpatterns = [path("jobs/", JobsView.as_view(), name="list"), path("applications/", ApplicationsView.as_view(), name="applications"), path("applications/<int:pk>/", ApplicationView.as_view(), name="application")]
