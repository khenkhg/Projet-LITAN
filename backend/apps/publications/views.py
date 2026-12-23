import re
from django.db import transaction
from django.http import HttpResponse
from rest_framework.viewsets import ModelViewSet
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions

from apps.accounts.models import AccountStatus, User
from apps.accounts.permissions import IsApprovedMember, is_director_or_admin
from .crossref import CrossrefError, fetch_crossref_work, normalize_doi
from .models import Publication, PublicationAuthor, PublicationType
from .serializers import PublicationSerializer


class CanEditPublication(permissions.BasePermission):
    """
    Object-level permission for updating/deleting a publication:
    - Approved director / site admin
    - Creator (created_by)
    - Any linked lab-member author
    """

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if is_director_or_admin(user):
            return True
        if obj.created_by_id == user.id:
            return True
        return obj.authors.filter(member_id=user.id).exists()


def _filter_publications(queryset, params):
    """Apply public query-parameter filters: team, author, year, type."""
    team = (params.get("team") or "").strip()
    if team:
        if team.isdigit():
            queryset = queryset.filter(teams__id=int(team))
        else:
            queryset = queryset.filter(teams__slug=team)

    author = (params.get("author") or "").strip()
    if author:
        if author.isdigit():
            queryset = queryset.filter(authors__member_id=int(author))
        else:
            queryset = queryset.filter(authors__author_name__icontains=author)

    year = (params.get("year") or "").strip()
    if year.isdigit():
        queryset = queryset.filter(year=int(year))

    pub_type = (params.get("type") or "").strip()
    if pub_type:
        queryset = queryset.filter(publication_type=pub_type)

    return queryset.distinct()


ENTRY_TYPE_MAP = {
    PublicationType.JOURNAL: "article",
    PublicationType.CONFERENCE: "inproceedings",
    PublicationType.BOOK_CHAPTER: "incollection",
    PublicationType.THESIS: "phdthesis",
    PublicationType.PREPRINT: "misc",
    PublicationType.PATENT: "misc",
    PublicationType.OTHER: "misc",
}


def _clean_bibtex_key(publication: Publication) -> str:
    """Build a valid ASCII BibTeX citation key (no spaces, commas, or slashes)."""
    first_author = publication.authors.order_by("order").first()
    if first_author:
        if first_author.member and first_author.member.last_name:
            base = first_author.member.last_name
        else:
            base = first_author.author_name.split()[-1] if first_author.author_name else "litan"
    else:
        base = "litan"
    slug_base = re.sub(r"[^A-Za-z0-9]", "", base) or "litan"
    return f"{slug_base}{publication.year}_{publication.pk}"


def _escape_bibtex(value: str) -> str:
    """Basic BibTeX escaping for text values placed inside braces."""
    return str(value).replace("{", "\\{").replace("}", "\\}").strip()


def format_publication_bibtex(publication: Publication) -> str:
    """Generate a single syntactically valid BibTeX entry from structured fields."""
    entry_type = ENTRY_TYPE_MAP.get(publication.publication_type, "misc")
    key = _clean_bibtex_key(publication)

    author_names = []
    for author in publication.authors.select_related("member").order_by("order"):
        if author.author_name:
            author_names.append(_escape_bibtex(author.author_name))
        elif author.member:
            author_names.append(_escape_bibtex(author.member.get_full_name() or author.member.username))

    lines = [f"@{entry_type}{{{key},"]
    lines.append(f"  title = {{{_escape_bibtex(publication.title)}}},")
    if author_names:
        lines.append(f"  author = {{{' and '.join(author_names)}}},")
    if publication.venue:
        venue_field = "journal"
        if entry_type in ("inproceedings", "incollection"):
            venue_field = "booktitle"
        elif entry_type == "phdthesis":
            venue_field = "school"
        elif entry_type == "misc":
            venue_field = "howpublished"
        lines.append(f"  {venue_field} = {{{_escape_bibtex(publication.venue)}}},")
    if publication.year:
        lines.append(f"  year = {{{publication.year}}},")
    if publication.volume:
        lines.append(f"  volume = {{{_escape_bibtex(publication.volume)}}},")
    if publication.issue:
        lines.append(f"  number = {{{_escape_bibtex(publication.issue)}}},")
    if publication.pages:
        lines.append(f"  pages = {{{_escape_bibtex(publication.pages)}}},")
    if publication.doi:
        lines.append(f"  doi = {{{_escape_bibtex(publication.doi)}}},")
    if publication.url:
        lines.append(f"  url = {{{_escape_bibtex(publication.url)}}},")
    if publication.abstract:
        lines.append(f"  abstract = {{{_escape_bibtex(publication.abstract)}}},")

    # Remove trailing comma on the last field for strict BibTeX compatibility
    if len(lines) > 1:
        lines[-1] = lines[-1].rstrip(",")
    lines.append("}")
    return "\n".join(lines)


class PublicationViewSet(ModelViewSet):
    """
    Publications CRUD + public filtering (?team=, ?author=, ?year=, ?type=).
    - Read: public (AllowAny).
    - Create: approved members only.
    - Update/Delete: creator, linked member author, or director/site admin.
    """

    queryset = (
        Publication.objects.prefetch_related("authors__member__profile", "teams")
        .all()
        .order_by("-year", "title")
    )
    serializer_class = PublicationSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        if self.action == "create":
            return [IsApprovedMember()]
        return [IsApprovedMember(), CanEditPublication()]

    def get_queryset(self):
        qs = super().get_queryset()
        return _filter_publications(qs, self.request.query_params).order_by("-year", "title")


class BibtexExportView(APIView):
    """
    Export a single publication as valid BibTeX.
    GET /api/publications/{pk}/bibtex/
    Add ?download=1 to receive an application/x-bibtex attachment.
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        try:
            publication = Publication.objects.prefetch_related("authors__member").get(pk=pk)
        except Publication.DoesNotExist:
            return Response(
                {"detail": "Publication introuvable."},
                status=status.HTTP_404_NOT_FOUND,
            )

        bibtex_content = format_publication_bibtex(publication)
        if request.query_params.get("download") in ("1", "true"):
            resp = HttpResponse(bibtex_content, content_type="application/x-bibtex; charset=utf-8")
            resp["Content-Disposition"] = f'attachment; filename="publication_{pk}.bib"'
            return resp
        return Response({"bibtex": bibtex_content}, status=status.HTTP_200_OK)


class BibtexListExportView(APIView):
    """
    Export all publications as a combined valid BibTeX file.
    GET /api/publications/bibtex/
    Add ?download=1 to receive an application/x-bibtex attachment.
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        publications = _filter_publications(
            Publication.objects.prefetch_related("authors__member").all(),
            request.query_params,
        ).order_by("-year", "title")
        entries = [format_publication_bibtex(pub) for pub in publications]
        bibtex_content = "\n\n".join(entries)

        if request.query_params.get("download") in ("1", "true"):
            resp = HttpResponse(bibtex_content, content_type="application/x-bibtex; charset=utf-8")
            resp["Content-Disposition"] = 'attachment; filename="litan_publications.bib"'
            return resp
        return Response({"bibtex": bibtex_content}, status=status.HTTP_200_OK)


def _match_approved_member(given: str, family: str):
    """Return the unique approved User matching first_name/last_name, or None."""
    if not given or not family:
        return None
    matches = list(
        User.objects.filter(
            status=AccountStatus.APPROVED,
            first_name__iexact=given,
            last_name__iexact=family,
        )[:2]
    )
    return matches[0] if len(matches) == 1 else None


class DOIImportView(APIView):
    """
    Import publications from real Crossref public API metadata.
    POST /api/publications/doi-import/
    Accepts JSON: {"dois": ["10.1234/...", "https://doi.org/10.5678/..."]}
    """

    permission_classes = [IsApprovedMember]

    def post(self, request):
        dois = request.data.get("dois", [])
        if not isinstance(dois, list) or not dois:
            return Response(
                {"detail": "La propriété 'dois' est requise et doit être une liste non vide."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(dois) > 20:
            return Response(
                {"detail": "Maximum 20 DOI par import."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        imported = []
        failed = []
        created_publications = []

        for raw_doi in dois:
            if not isinstance(raw_doi, str) or not raw_doi.strip():
                failed.append({"doi": str(raw_doi), "reason": "DOI vide ou invalide."})
                continue

            try:
                clean_doi = normalize_doi(raw_doi)
            except CrossrefError as exc:
                failed.append({"doi": raw_doi.strip(), "reason": str(exc)})
                continue

            if Publication.objects.filter(doi__iexact=clean_doi).exists():
                failed.append({"doi": clean_doi, "reason": "Déjà existant."})
                continue

            try:
                meta = fetch_crossref_work(clean_doi)
            except CrossrefError as exc:
                failed.append({"doi": clean_doi, "reason": str(exc)})
                continue

            authors_meta = meta.pop("authors", [])
            with transaction.atomic():
                pub = Publication.objects.create(**meta, created_by=request.user)
                team_ids = set()
                for idx, author in enumerate(authors_meta, start=1):
                    member = _match_approved_member(author.get("given", ""), author.get("family", ""))
                    PublicationAuthor.objects.create(
                        publication=pub,
                        member=member,
                        author_name=author["author_name"],
                        order=idx,
                    )
                    if member is not None:
                        team_ids.update(
                            member.team_memberships.filter(is_active=True).values_list("team_id", flat=True)
                        )
                if team_ids:
                    pub.teams.set(team_ids)

            imported.append(clean_doi)
            created_publications.append(PublicationSerializer(pub, context={"request": request}).data)

        return Response(
            {
                "imported": imported,
                "failed": failed,
                "created_publications": created_publications,
                "total": len(dois),
                "success_count": len(imported),
                "error_count": len(failed),
            },
            status=status.HTTP_200_OK,
        )
