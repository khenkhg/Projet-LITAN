from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r"", views.TeamViewSet, basename="team")

urlpatterns = [
    path("slug/<slug:old_slug>/", views.TeamSlugRedirectView.as_view(), name="team-slug-redirect"),
    path("", include(router.urls)),
]
