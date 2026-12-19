from django.db.models import Q
from django.http import HttpResponse
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.permissions import BasePermission, SAFE_METHODS, AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet

from apps.accounts.models import User, AccountStatus
from apps.accounts.permissions import IsApprovedMember
from .bibtex import publication_to_bibtex, publications_to_bibtex
from .crossref import fetch_crossref_metadata
from .models import Publication
from .serializers import PublicationSerializer, DOIImportSerializer


def filter_publications_queryset(queryset, params):
    """Shared filter logic for both PublicationViewSet and BibtexListExportView."""
    team = params.get("team")
    if team:
        if team.isdigit():
            queryset = queryset.filter(teams__id=int(team))
        else:
            queryset = queryset.filter(teams__slug=team)

    author = params.get("author")
    if author:
        if author.isdigit():
            queryset = queryset.filter(
                authors__member_id=int(author),
                authors__member__status=AccountStatus.APPROVED,
            )
        else:
            queryset = queryset.filter(
                Q(
                    authors__member__profile__slug=author,
                    authors__member__status=AccountStatus.APPROVED,
                )
                | Q(authors__author_name__icontains=author)
            )

    year = params.get("year")
    if year and year.isdigit():
        queryset = queryset.filter(year=int(year))

    pub_type = params.get("type") or params.get("publication_type")
    if pub_type:
        queryset = queryset.filter(publication_type=pub_type)

    return queryset.distinct()


class IsApprovedAuthorOrAdmin(BasePermission):
    """
    - GET/HEAD/OPTIONS: open to all visitors.
    - POST: any approved member.
    - PUT/PATCH/DELETE: creator, linked lab-member author, leader of an
      associated team, or director/site admin.
    """

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_approved
        )

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        if not (user and user.is_authenticated and user.is_approved):
            return False
        if user.can_manage_site:
            return True
        if obj.created_by_id == user.id:
            return True
        if obj.authors.filter(member_id=user.id).exists():
            return True
        if obj.teams.filter(leader_id=user.id).exists():
            return True
        return False


class PublicationViewSet(ModelViewSet):
    """
    Laboratory publications API.
    Supports filtering by team (slug/id), author (member slug/id/name), year, and type.
    """

    serializer_class = PublicationSerializer
    permission_classes = [IsApprovedAuthorOrAdmin]

    def get_queryset(self):
        qs = (
            Publication.objects.all()
            .select_related("created_by")
            .prefetch_related("teams", "authors__member__profile")
        )
        qs = filter_publications_queryset(qs, self.request.query_params)
        return qs.order_by("-year", "title")

    @action(detail=False, methods=["get"], url_path="years", permission_classes=[AllowAny])
    def years(self, request):
        """Returns distinct publication years in descending order for filter dropdowns."""
        years = list(
            Publication.objects.order_by("-year")
            .values_list("year", flat=True)
            .distinct()
        )
        return Response(years)


class BibtexExportView(APIView):
    """Exports a single publication as BibTeX."""

    permission_classes = [AllowAny]

    def get(self, request, pk):
        try:
            pub = Publication.objects.prefetch_related("authors").get(pk=pk)
        except Publication.DoesNotExist:
            raise NotFound("Publication introuvable.")

        bib_content = publication_to_bibtex(pub) + "\n"
        response = HttpResponse(bib_content, content_type="text/plain; charset=utf-8")
        if request.query_params.get("inline") != "1":
            response["Content-Disposition"] = f'attachment; filename="publication_{pub.pk}.bib"'
        return response


class BibtexListExportView(APIView):
    """Exports a filtered list of publications as a single BibTeX file."""

    permission_classes = [AllowAny]

    def get(self, request):
        qs = Publication.objects.all().prefetch_related("authors").order_by("-year", "title")
        qs = filter_publications_queryset(qs, request.query_params)
        bib_content = publications_to_bibtex(qs) if qs.exists() else ""
        response = HttpResponse(bib_content, content_type="text/plain; charset=utf-8")
        if request.query_params.get("inline") != "1":
            response["Content-Disposition"] = 'attachment; filename="litan_publications.bib"'
        return response


class DOIImportView(APIView):
    """
    Fetches publication metadata from Crossref for preview ONLY.
    Does NOT save to the database — the user reviews and submits via POST /api/publications/.
    """

    permission_classes = [IsApprovedMember]

    def post(self, request):
        serializer = DOIImportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        doi = serializer.validated_data["doi"]

        try:
            metadata = fetch_crossref_metadata(doi)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        # Best-effort match against APPROVED lab members by full name
        approved_members = list(
            User.objects.filter(status=AccountStatus.APPROVED).select_related("profile")
        )
        member_lookup = {}
        for m in approved_members:
            full = (m.get_full_name() or "").strip().lower()
            if full:
                member_lookup[full] = m

        for idx, author in enumerate(metadata.get("authors", []), start=1):
            author["order"] = idx
            matched = member_lookup.get(author["author_name"].strip().lower())
            author["member"] = matched.id if matched else None
            author["member_name"] = matched.get_full_name() if matched else ""

        existing = Publication.objects.filter(doi__iexact=metadata["doi"]).first()
        metadata["already_exists"] = bool(existing)
        metadata["existing_id"] = existing.id if existing else None

        return Response(metadata, status=status.HTTP_200_OK)
