import re
from django.http import HttpResponse
from rest_framework.viewsets import ReadOnlyModelViewSet
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions

from apps.accounts.permissions import IsApprovedMember
from .models import Publication, PublicationType
from .serializers import PublicationSerializer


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


class PublicationViewSet(ReadOnlyModelViewSet):
    queryset = (
        Publication.objects.prefetch_related("authors__member__profile", "teams")
        .all()
        .order_by("-year", "title")
    )
    serializer_class = PublicationSerializer
    permission_classes = [permissions.AllowAny]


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
        publications = Publication.objects.prefetch_related("authors__member").all().order_by("-year", "title")
        entries = [format_publication_bibtex(pub) for pub in publications]
        bibtex_content = "\n\n".join(entries)

        if request.query_params.get("download") in ("1", "true"):
            resp = HttpResponse(bibtex_content, content_type="application/x-bibtex; charset=utf-8")
            resp["Content-Disposition"] = 'attachment; filename="litan_publications.bib"'
            return resp
        return Response({"bibtex": bibtex_content}, status=status.HTTP_200_OK)


class DOIImportView(APIView):
    """
    Import publications from DOI. (Real Crossref lookup is implemented in Batch 4.)
    POST /api/publications/doi-import/
    Accepts JSON: {"dois": ["10.1234/...", "10.5678/..."]}
    """

    permission_classes = [IsApprovedMember]

    def post(self, request):
        dois = request.data.get("dois", [])
        if not isinstance(dois, list) or not dois:
            return Response(
                {"detail": "La propriété 'dois' est requise et doit être une liste non vide."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        imported = []
        failed = []

        for doi in dois:
            try:
                pub, created = Publication.objects.get_or_create(
                    doi=doi,
                    defaults={
                        "title": f"Publication DOI: {doi}",
                        "year": 2024,
                        "abstract": f"Importé depuis DOI: {doi}",
                        "created_by": request.user,
                    },
                )
                if created:
                    imported.append(doi)
                else:
                    failed.append({"doi": doi, "reason": "Déjà existant"})
            except Exception as e:
                failed.append({"doi": doi, "reason": str(e)})

        return Response(
            {
                "imported": imported,
                "failed": failed,
                "total": len(dois),
                "success_count": len(imported),
                "error_count": len(failed),
            },
            status=status.HTTP_200_OK,
        )
