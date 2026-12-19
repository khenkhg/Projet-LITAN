from django.db.models import Q
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.permissions import BasePermission, SAFE_METHODS
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.accounts.permissions import IsDirectorOrAdmin
from .models import News
from .serializers import NewsSerializer


class IsNewsAuthorLeaderOrAdmin(BasePermission):
    """
    - GET/HEAD/OPTIONS: open to all visitors (queryset filters unpublished items).
    - POST: director/site admin, or any approved team leader (serializer restricts team).
    - PUT/PATCH/DELETE: director/site admin, or the leader of the news' team.
    """

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        if not (user and user.is_authenticated and user.is_approved):
            return False
        if user.can_manage_site:
            return True
        return user.led_teams.exists()

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        if not (user and user.is_authenticated and user.is_approved):
            return False
        if user.can_manage_site:
            return True
        return bool(obj.team and obj.team.leader_id == user.id)


class NewsViewSet(ModelViewSet):
    """
    News API for the laboratory showcase.
    - Public sees only published news.
    - Team leaders also see unpublished news from their own teams.
    - Director/site admin see all news and can publish/unpublish any item.
    """

    lookup_field = "slug"
    serializer_class = NewsSerializer
    permission_classes = [IsNewsAuthorLeaderOrAdmin]

    def get_queryset(self):
        user = self.request.user
        qs = News.objects.select_related("author", "team")

        if user.is_authenticated and user.is_approved and user.can_manage_site:
            pass
        elif user.is_authenticated and user.is_approved and user.led_teams.exists():
            qs = qs.filter(Q(is_published=True) | Q(team__leader=user))
        else:
            qs = qs.filter(is_published=True)

        team = self.request.query_params.get("team")
        if team:
            if team == "lab":
                qs = qs.filter(team__isnull=True)
            elif team.isdigit():
                qs = qs.filter(team_id=int(team))
            else:
                qs = qs.filter(team__slug=team)

        is_published = self.request.query_params.get("is_published")
        if is_published in ("true", "false"):
            qs = qs.filter(is_published=(is_published == "true"))

        return qs.order_by("-published_at")

    @action(detail=True, methods=["post"], url_path="toggle-publish", permission_classes=[IsDirectorOrAdmin])
    def toggle_publish(self, request, slug=None):
        """Director/admin moderation action to publish or unpublish an article."""
        article = self.get_object()
        article.is_published = not article.is_published
        article.save(update_fields=["is_published"])
        return Response(
            {"id": article.id, "slug": article.slug, "is_published": article.is_published},
            status=status.HTTP_200_OK,
        )
