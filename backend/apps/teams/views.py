from rest_framework import status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.viewsets import ReadOnlyModelViewSet

from .models import Team, TeamSlugRedirect
from .serializers import TeamSerializer


class TeamViewSet(ReadOnlyModelViewSet):
    queryset = Team.objects.all().order_by("name")
    serializer_class = TeamSerializer
    permission_classes = [permissions.AllowAny]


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
