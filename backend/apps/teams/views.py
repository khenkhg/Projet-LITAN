from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.viewsets import ReadOnlyModelViewSet
from rest_framework import permissions
from .models import Team
from .serializers import TeamSerializer


class TeamViewSet(ReadOnlyModelViewSet):
    queryset = Team.objects.all()
    serializer_class = TeamSerializer
    permission_classes = [permissions.AllowAny]


class TeamSlugRedirectView(APIView):
    def get(self, request, old_slug):
        # Try to find a team with this slug (case-insensitive match)
        try:
            team = Team.objects.get(slug__iexact=old_slug)
            return Response(
                {"detail": f"Équipe: {team.name}, slug: {team.slug}"},
                status=status.HTTP_302_FOUND,
            )
        except Team.DoesNotExist:
            return Response(
                {"detail": "Équipe introuvable."},
                status=status.HTTP_404_NOT_FOUND,
            )
