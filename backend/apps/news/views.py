from django.db.models import Q
from django.utils.translation import gettext_lazy as _
from rest_framework import permissions
from rest_framework.exceptions import PermissionDenied
from rest_framework.viewsets import ModelViewSet

from apps.accounts.permissions import (
    IsApprovedMember,
    is_approved_user,
    is_director_or_admin,
)
from apps.teams.models import Team
from .models import News
from .serializers import NewsSerializer


def _is_team_leader(user) -> bool:
    return is_approved_user(user) and Team.objects.filter(leader=user).exists()


class CanManageNews(permissions.BasePermission):
    """
    - Create: approved team leaders (for their own teams) or director/admin.
    - Update/Delete: director/admin (all news, including lab-wide) or the
      approved leader of the news item's team.
    """

    message = "Seul un responsable d'équipe concerné ou la direction peut gérer cette actualité."

    def has_permission(self, request, view):
        user = request.user
        if not is_approved_user(user):
            return False
        return is_director_or_admin(user) or _is_team_leader(user)

    def has_object_permission(self, request, view, obj):
        if is_director_or_admin(request.user):
            return True
        if obj.team_id is None:
            return False
        return obj.team.leader_id == request.user.id


class NewsViewSet(ModelViewSet):
    """
    Laboratory news endpoint:
    - Read: public sees published news only; team leaders also see drafts of
      their own teams; director/admin sees all news including drafts.
      Pass ?published=1 to force published-only (used by HomePage).
    - Write: director/admin (all teams + lab-wide) or team leader (own team only).
    """

    serializer_class = NewsSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsApprovedMember(), CanManageNews()]

    def get_queryset(self):
        user = self.request.user
        qs = News.objects.select_related("author", "team")

        published_only = (self.request.query_params.get("published") or "").strip().lower()
        if published_only in ("1", "true", "yes"):
            return qs.filter(is_published=True)

        if is_director_or_admin(user):
            return qs
        if is_approved_user(user):
            return qs.filter(Q(is_published=True) | Q(team__leader=user)).distinct()
        return qs.filter(is_published=True)

    def _check_author_tampering(self, request, expected_author_id):
        if is_director_or_admin(request.user):
            return
        if "author" not in request.data:
            return
        incoming = request.data.get("author")
        incoming_val = str(incoming) if incoming not in (None, "") else None
        expected_val = str(expected_author_id) if expected_author_id is not None else None
        if incoming_val != expected_val:
            raise PermissionDenied(
                _("Vous ne pouvez pas modifier l'auteur d'une actualité.")
            )

    def _check_leader_team_create(self, request):
        if is_director_or_admin(request.user):
            return
        raw_team = request.data.get("team")
        if raw_team in (None, ""):
            raise PermissionDenied(
                _("Un responsable d'équipe doit associer l'actualité à son équipe.")
            )
        try:
            team_id = int(raw_team)
        except (TypeError, ValueError):
            raise PermissionDenied(_("Équipe invalide."))
        if not Team.objects.filter(pk=team_id, leader=request.user).exists():
            raise PermissionDenied(
                _("Vous ne pouvez publier des actualités que pour votre propre équipe.")
            )

    def _check_leader_team_update(self, request, instance):
        if is_director_or_admin(request.user):
            return
        if "team" not in request.data:
            return
        raw_team = request.data.get("team")
        if raw_team in (None, ""):
            raise PermissionDenied(
                _("Vous ne pouvez pas déplacer une actualité vers une autre équipe ou le laboratoire.")
            )
        try:
            team_id = int(raw_team)
        except (TypeError, ValueError):
            raise PermissionDenied(
                _("Vous ne pouvez pas déplacer une actualité vers une autre équipe ou le laboratoire.")
            )
        if team_id != instance.team_id:
            raise PermissionDenied(
                _("Vous ne pouvez pas déplacer une actualité vers une autre équipe ou le laboratoire.")
            )

    def create(self, request, *args, **kwargs):
        self._check_author_tampering(request, request.user.id)
        self._check_leader_team_create(request)
        return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        self._check_author_tampering(request, instance.author_id)
        self._check_leader_team_update(request, instance)
        return super().update(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    def perform_update(self, serializer):
        serializer.save(author=serializer.instance.author)
