from django.db import transaction
from django.db.models.deletion import ProtectedError
from django.utils.translation import gettext_lazy as _
from rest_framework import status, permissions
from rest_framework.exceptions import PermissionDenied
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.accounts.permissions import (
    IsApprovedMember,
    IsDirectorOrAdmin,
    is_approved_user,
    is_director_or_admin,
)
from .models import Team, TeamSlugRedirect
from .serializers import TeamSerializer


DIRECTOR_ONLY_FIELDS = ("name", "slug", "acronym", "leader")


class CanEditTeam(permissions.BasePermission):
    """
    Object-level permission allowing updates only by:
    - An approved director or site admin (any team)
    - The approved leader of THIS team
    """

    message = "Seul le responsable de cette équipe ou la direction peut la modifier."

    def has_permission(self, request, view):
        return is_approved_user(request.user)

    def has_object_permission(self, request, view, obj):
        if is_director_or_admin(request.user):
            return True
        return obj.leader_id == request.user.id


class TeamViewSet(ModelViewSet):
    """
    Research teams endpoint:
    - list / retrieve: public (AllowAny), safe leader & Law 18-07 member data.
    - create / destroy: approved director or site admin only.
    - update / partial_update: own team's approved leader (description &
      research_axes only) or director/admin (all fields).
    """

    serializer_class = TeamSerializer

    def get_queryset(self):
        return (
            Team.objects.select_related("leader", "leader__profile")
            .prefetch_related("memberships__user__profile")
            .order_by("name")
        )

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        if self.action in ("update", "partial_update"):
            return [IsApprovedMember(), CanEditTeam()]
        return [IsDirectorOrAdmin()]

    def _reject_director_only_changes(self, request, instance):
        if is_director_or_admin(request.user):
            return
        for field in DIRECTOR_ONLY_FIELDS:
            if field not in request.data:
                continue
            incoming = request.data.get(field)
            if field == "leader":
                current_val = str(instance.leader_id) if instance.leader_id is not None else None
                incoming_val = str(incoming) if incoming not in (None, "") else None
                if incoming_val != current_val:
                    raise PermissionDenied(
                        _("Seule la direction peut changer le responsable d'une équipe.")
                    )
            else:
                current_val = str(getattr(instance, field) or "")
                incoming_val = str(incoming or "")
                if incoming_val != current_val:
                    raise PermissionDenied(
                        _("Seule la direction peut renommer une équipe ou modifier son slug/acronyme.")
                    )

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        self._reject_director_only_changes(request, instance)
        return super().update(request, *args, **kwargs)

    def perform_update(self, serializer):
        old_slug = serializer.instance.slug
        with transaction.atomic():
            team = serializer.save()
            if old_slug and team.slug != old_slug:
                TeamSlugRedirect.objects.update_or_create(
                    old_slug=old_slug,
                    defaults={"team": team},
                )
                TeamSlugRedirect.objects.filter(old_slug=team.slug, team=team).delete()

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        try:
            self.perform_destroy(instance)
        except ProtectedError:
            return Response(
                {
                    "detail": _(
                        "Impossible de supprimer cette équipe car elle possède des offres associées. "
                        "Réassignez ou supprimez d'abord ces offres."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class TeamSlugRedirectView(APIView):
    """
    Public endpoint resolving old team slugs (after rename/merge) via
    TeamSlugRedirect so bookmarks and external links keep working.
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request, old_slug):
        redirect_obj = (
            TeamSlugRedirect.objects.select_related("team")
            .filter(old_slug__iexact=old_slug)
            .first()
        )
        if redirect_obj:
            return Response(
                {
                    "id": redirect_obj.team.id,
                    "old_slug": redirect_obj.old_slug,
                    "slug": redirect_obj.team.slug,
                    "name": redirect_obj.team.name,
                    "redirected": True,
                },
                status=status.HTTP_200_OK,
            )

        team = Team.objects.filter(slug__iexact=old_slug).first()
        if team:
            return Response(
                {
                    "id": team.id,
                    "old_slug": old_slug,
                    "slug": team.slug,
                    "name": team.name,
                    "redirected": False,
                },
                status=status.HTTP_200_OK,
            )

        return Response(
            {"detail": "Équipe introuvable."},
            status=status.HTTP_404_NOT_FOUND,
        )
