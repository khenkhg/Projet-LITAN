from rest_framework import status
from rest_framework.viewsets import ModelViewSet
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import BasePermission, SAFE_METHODS, AllowAny
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, NotFound

from .models import Team, TeamMembership, TeamSlugRedirect
from .serializers import (
    TeamListSerializer,
    TeamDetailSerializer,
    TeamCreateUpdateSerializer,
    TeamLeaderUpdateSerializer,
    TeamMergeSerializer,
)
from apps.accounts.models import AccountStatus
from apps.accounts.permissions import IsDirectorOrAdmin


class IsTeamLeaderOrAdmin(BasePermission):
    """
    - Safe methods (GET, HEAD, OPTIONS): open to everyone.
    - POST (create) / DELETE (destroy): only site admins and director.
    - PUT / PATCH (update): site admins, director, or the team's designated leader.
    """

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        if request.method == "POST" and view.action == "create":
            return bool(
                request.user
                and request.user.is_authenticated
                and request.user.is_approved
                and request.user.can_manage_site
            )
        return bool(request.user and request.user.is_authenticated and request.user.is_approved)

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        if request.method == "DELETE":
            return bool(request.user and request.user.can_manage_site)

        # PUT or PATCH
        if request.user.can_manage_site:
            return True
        if obj.leader == request.user:
            return True
        return False


class TeamViewSet(ModelViewSet):
    """
    API endpoint for laboratory teams.
    - Public listing and details (with members and publication counts).
    - Creation/Deletion: reserved for Director and Site Admin.
    - Editing: Team leader can edit description and research axes;
               Director/Admin can edit all fields (name, slug, leader).
    - Merging: Action /api/teams/<slug>/merge-into/ reserved for Director/Admin.
    """

    lookup_field = "slug"
    permission_classes = [IsTeamLeaderOrAdmin]
    queryset = Team.objects.all().select_related("leader").prefetch_related("memberships__user")

    def get_serializer_class(self):
        if self.action == "list":
            return TeamListSerializer
        if self.action in ("create", "destroy"):
            return TeamCreateUpdateSerializer
        if self.action in ("update", "partial_update"):
            if self.request.user and self.request.user.can_manage_site:
                return TeamCreateUpdateSerializer
            return TeamLeaderUpdateSerializer
        return TeamDetailSerializer

    def update(self, request, *args, **kwargs):
        team = self.get_object()
        # If leader is not admin, prevent tampering with name/slug/leader
        if not request.user.can_manage_site and team.leader == request.user:
            forbidden_fields = {"name", "slug", "acronym", "leader", "leader_id"}
            attempted = forbidden_fields.intersection(set(request.data.keys()))
            if attempted:
                raise PermissionDenied(
                    f"Le responsable d'équipe ne peut pas modifier les champs suivants : {', '.join(attempted)}."
                )

        return super().update(request, *args, **kwargs)

    @action(detail=True, methods=["post"], url_path="merge-into", permission_classes=[IsDirectorOrAdmin])
    def merge_into(self, request, slug=None):
        source_team = self.get_object()
        serializer = TeamMergeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        target_team = serializer.validated_data["target_team_id"]
        keep_source_leader = serializer.validated_data.get("keep_source_leader", False)

        if source_team.id == target_team.id:
            return Response(
                {"detail": "Une équipe ne peut pas être fusionnée avec elle-même."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        source_team.merge_into(target_team, keep_source_leader=keep_source_leader)

        return Response(
            {
                "detail": f"L'équipe '{source_team.name}' a été fusionnée dans '{target_team.name}'.",
                "target_team_slug": target_team.slug,
            },
            status=status.HTTP_200_OK,
        )


class TeamSlugRedirectView(APIView):
    """
    Endpoint checking if an old slug was redirected to a new team slug.
    Allows frontend and external links to smoothly redirect.
    """

    permission_classes = [AllowAny]

    def get(self, request, old_slug):
        # 1. Check if a redirect exists
        redirect = TeamSlugRedirect.objects.filter(old_slug=old_slug).select_related("team").first()
        if redirect:
            return Response(
                {
                    "is_redirect": True,
                    "target_slug": redirect.team.slug,
                    "team_name": redirect.team.name,
                    "team_id": redirect.team.id,
                },
                status=status.HTTP_200_OK,
            )

        # 2. Check if team exists directly with this slug
        direct_team = Team.objects.filter(slug=old_slug).first()
        if direct_team:
            return Response(
                {
                    "is_redirect": False,
                    "target_slug": direct_team.slug,
                    "team_name": direct_team.name,
                    "team_id": direct_team.id,
                },
                status=status.HTTP_200_OK,
            )

        raise NotFound(f"Aucune équipe ou redirection trouvée pour le slug '{old_slug}'.")
