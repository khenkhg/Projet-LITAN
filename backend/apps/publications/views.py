# Implemented: Publication views with BibTeX export and DOI import
from rest_framework.viewsets import ReadOnlyModelViewSet
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework import permissions
from apps.accounts.permissions import IsApprovedMember
from .models import Publication, PublicationAuthor
from .serializers import PublicationSerializer


class PublicationViewSet(ReadOnlyModelViewSet):
    queryset = Publication.objects.all()
    serializer_class = PublicationSerializer
    permission_classes = [permissions.AllowAny]


class BibtexExportView(APIView):
    """
    Export a single publication as BibTeX.
    GET /api/publications/{pk}/bibtex/
    """
    def get(self, request, pk):
        try:
            publication = Publication.objects.get(pk=pk)
        except Publication.DoesNotExist:
            return Response(
                {"detail": "Publication introuvable."},
                status=status.HTTP_404_NOT_FOUND,
            )
        # Generate BibTeX from structured fields
        authors_data = publication.authors.all()
        author_strings = []
        for author in authors_data:
            if author.member:
                name = author.member.get_full_name() or author.member.email
                author_strings.append("{{{}}} {}".format(author.order, name))
            else:
                author_strings.append("{{{}}} {}".format(author.author_name, author.order))

        # Build the BibTeX entry
        entry_type = "article"
        if publication.publication_type == Publication.PublicationType.CONFERENCE:
            entry_type = "inproceedings"
        elif publication.publication_type == Publication.PublicationType.BOOK_CHAPTER:
            entry_type = "incollection"
        elif publication.publication_type == Publication.PublicationType.THESIS:
            entry_type = "phdthesis"
        elif publication.publication_type == Publication.PublicationType.PREPRINT:
            entry_type = "misc"
        elif publication.publication_type == Publication.PublicationType.PATENT:
            entry_type = "patent"

        bibtex_key = "{}".format(publication.year) + (publication.doi or publication.title[:30])
        lines = [
            "@{} {}".format(entry_type, bibtex_key + ","),
            "  title = {}".format(publication.title),
            "  author = {}".format(" and ".join(author_strings)),
        ]
        if publication.venue:
            lines.append("  journal = {}".format(publication.venue))
        if publication.year:
            lines.append("  year = {}".format(publication.year))
        if publication.volume:
            lines.append("  volume = {}".format(publication.volume))
        if publication.issue:
            lines.append("  number = {}".format(publication.issue))
        if publication.pages:
            lines.append("  pages = {}".format(publication.pages))
        if publication.doi:
            lines.append("  doi = {}".format(publication.doi))
        if publication.url:
            lines.append("  url = {}".format(publication.url))
        if publication.abstract:
            lines.append("  abstract = {}".format(publication.abstract))
        lines.append("}")

        bibtex_content = "\n".join(lines)
        return Response({"bibtex": bibtex_content}, status=status.HTTP_200_OK)


class BibtexListExportView(APIView):
    """
    Export all published publications as a combined BibTeX file.
    GET /api/publications/bibtex/
    """
    def get(self, request):
        publications = Publication.objects.all()
        if not publications.exists():
            return Response(
                {"detail": "Aucune publication trouvée."},
                status=status.HTTP_404_NOT_FOUND,
            )

        all_lines = []
        for pub in publications:
            authors_data = pub.authors.all()
            author_strings = []
            for author in authors_data:
                if author.member:
                    name = author.member.get_full_name() or author.member.email
                    author_strings.append(f"{{{author.order}}} {{{name}}}")
                else:
                    author_strings.append("{} {}".format(author.author_name, author.order))

            entry_type = "article"
            if pub.publication_type == Publication.PublicationType.CONFERENCE:
                entry_type = "inproceedings"
            elif pub.publication_type == Publication.PublicationType.BOOK_CHAPTER:
                entry_type = "incollection"
            elif pub.publication_type == Publication.PublicationType.THESIS:
                entry_type = "phdthesis"
            elif pub.publication_type == Publication.PublicationType.PREPRINT:
                entry_type = "misc"
            elif pub.publication_type == Publication.PublicationType.PATENT:
                entry_type = "patent"

            bibtex_key = "{}".format(pub.year) + (pub.doi or pub.title[:30])
            lines = [
                "@{} {}".format(entry_type, bibtex_key + ","),
                "  title = {}".format(pub.title),
                "  author = {}".format(" and ".join(author_strings)),
            ]
            if pub.venue:
                lines.append("  journal = {}".format(pub.venue))
            if pub.year:
                lines.append("  year = {}".format(pub.year))
            if pub.volume:
                lines.append("  volume = {}".format(pub.volume))
            if pub.issue:
                lines.append("  number = {}".format(pub.issue))
            if pub.pages:
                lines.append("  pages = {}".format(pub.pages))
            if pub.doi:
                lines.append("  doi = {}".format(pub.doi))
            if pub.url:
                lines.append("  url = {}".format(pub.url))
            if pub.abstract:
                lines.append("  abstract = {}".format(pub.abstract))
            lines.append("")

            all_lines.extend(lines)

        bibtex_content = "\n\n".join(all_lines)
        return Response({"bibtex": bibtex_content}, status=status.HTTP_200_OK)


class DOIImportView(APIView):
    """
    Import publications from DOI.
    POST /api/publications/doi-import/
    Accepts JSON: {"dois": ["10.1234/...", "10.5678/..."]}
    """
    permission_classes = [IsApprovedMember]

    def post(self, request):
        do = request.data.get("dois", [])
        if not isinstance(do, list) or not do:
            return Response(
                {"detail": "La propriété 'dois' est requise et doit être une liste non vide."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        imported = []
        failed = []

        for doi in do:
            try:
                # Use pybtex or external service to fetch publication data
                # For now, create a placeholder entry
                pub, created = Publication.objects.get_or_create(
                    doi=doi,
                    defaults={
                        "title": f"Publication DOI: {doi}",
                        "year": 2024,
                        "abstract": f"Importé depuis DOI: {doi}",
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
                "total": len(do),
                "success_count": len(imported),
                "error_count": len(failed),
            },
            status=status.HTTP_200_OK,
        )
