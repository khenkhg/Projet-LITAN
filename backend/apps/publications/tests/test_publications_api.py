import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, User
from apps.publications.models import Publication, PublicationAuthor, PublicationType


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def sample_publication(db):
    user = User.objects.create(
        email="author@estin.dz",
        username="author@estin.dz",
        first_name="Amine",
        last_name="Benali",
        status=AccountStatus.APPROVED,
    )
    pub = Publication.objects.create(
        title="Deep Learning for Edge {IoT}",
        publication_type=PublicationType.CONFERENCE,
        year=2025,
        venue="IEEE International Conference on IoT",
        pages="10-18",
        doi="10.1234/litan.2025.001",
    )
    PublicationAuthor.objects.create(publication=pub, member=user, author_name="Benali, Amine", order=1)
    PublicationAuthor.objects.create(publication=pub, member=None, author_name="Doe, Jane", order=2)
    return pub


@pytest.mark.django_db
class TestPublicationsRoutesAndBibtex:
    def test_bibtex_list_and_doi_routes_not_swallowed_by_router(self, api_client, sample_publication):
        assert reverse("publication-bibtex-list") == "/api/publications/bibtex/"
        assert reverse("publication-doi-import") == "/api/publications/doi-import/"

        res = api_client.get("/api/publications/bibtex/")
        assert res.status_code == 200
        assert "bibtex" in res.data

        # Visitor cannot call doi-import (403, NOT 404!)
        doi_res = api_client.post("/api/publications/doi-import/", {"dois": ["10.1/x"]}, format="json")
        assert doi_res.status_code == 403

    def test_single_bibtex_valid_format_and_public(self, api_client, sample_publication):
        url = reverse("publication-bibtex", args=[sample_publication.id])
        res = api_client.get(url)
        assert res.status_code == 200
        bib = res.data["bibtex"]

        assert bib.startswith("@inproceedings{Benali2025_")
        assert "title = {Deep Learning for Edge \\{IoT\\}}" in bib
        assert "author = {Benali, Amine and Doe, Jane}" in bib
        assert "booktitle = {IEEE International Conference on IoT}" in bib
        assert "year = {2025}" in bib
        assert "doi = {10.1234/litan.2025.001}" in bib
        assert bib.endswith("}")

    def test_bibtex_download_mode(self, api_client, sample_publication):
        res = api_client.get(reverse("publication-bibtex-list") + "?download=1")
        assert res.status_code == 200
        assert "application/x-bibtex" in res["Content-Type"]
        assert "@inproceedings{" in res.content.decode("utf-8")

    def test_bibtex_list_empty_returns_200(self, api_client):
        res = api_client.get(reverse("publication-bibtex-list"))
        assert res.status_code == 200
        assert res.data["bibtex"] == ""

    def test_publication_serializer_includes_safe_authors_and_teams(self, api_client, sample_publication):
        from apps.teams.models import Team

        t = Team.objects.create(name="Edge AI", slug="edge-ai", acronym="EAI")
        sample_publication.teams.add(t)

        res = api_client.get(reverse("publication-detail", args=[sample_publication.id]))
        assert res.status_code == 200
        assert len(res.data["authors"]) == 2
        assert res.data["authors"][0]["author_name"] == "Benali, Amine"
        assert res.data["authors"][0]["member"]["full_name"] == "Amine Benali"
        assert "email" not in res.data["authors"][0]["member"]
        assert res.data["authors"][1]["member"] is None
        assert res.data["team_details"][0]["acronym"] == "EAI"
