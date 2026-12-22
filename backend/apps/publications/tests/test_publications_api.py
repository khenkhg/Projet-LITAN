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


@pytest.mark.django_db
class TestPublicationsCRUDAndFilters:
    def test_create_with_authors_snapshots_teams_and_checks_permissions(self, api_client):
        from apps.teams.models import Team, TeamMembership

        alice = User.objects.create(
            email="alice-pub@estin.dz",
            username="alice-pub@estin.dz",
            first_name="Alice",
            last_name="A",
            status=AccountStatus.APPROVED,
        )
        bob = User.objects.create(
            email="bob-pub@estin.dz",
            username="bob-pub@estin.dz",
            first_name="Bob",
            last_name="B",
            status=AccountStatus.APPROVED,
        )
        pending = User.objects.create(
            email="pend-pub@estin.dz",
            username="pend-pub@estin.dz",
            status=AccountStatus.PENDING,
        )
        director = User.objects.create(
            email="dir-pub@estin.dz",
            username="dir-pub@estin.dz",
            status=AccountStatus.APPROVED,
            is_director=True,
        )
        team = Team.objects.create(name="Vision", slug="vision", acronym="VIS")
        TeamMembership.objects.create(team=team, user=alice, is_active=True)

        list_url = reverse("publication-list")
        payload = {
            "title": "Zero-Shot Detection",
            "publication_type": PublicationType.JOURNAL,
            "year": 2026,
            "doi": "   ",
            "authors_data": [
                {"author_name": "Alice A", "member": alice.id},
                {"author_name": "External Coauthor", "member": None},
            ],
        }

        # Visitor and pending denied
        assert api_client.post(list_url, payload, format="json").status_code == 403
        api_client.force_login(pending)
        assert api_client.post(list_url, payload, format="json").status_code == 403

        # Approved member creates; blank DOI -> None; teams auto-snapshotted from author
        api_client.force_login(alice)
        res = api_client.post(list_url, payload, format="json")
        assert res.status_code == 201
        pub_id = res.data["id"]
        assert res.data["doi"] is None
        assert res.data["created_by"] == alice.id
        assert len(res.data["authors"]) == 2
        assert res.data["team_details"][0]["slug"] == "vision"

        detail_url = reverse("publication-detail", args=[pub_id])

        # Unrelated approved member cannot edit/delete
        api_client.force_login(bob)
        assert api_client.patch(detail_url, {"title": "Hijacked"}, format="json").status_code == 403
        assert api_client.delete(detail_url).status_code == 403

        # Creator can update authors atomically
        api_client.force_login(alice)
        upd = api_client.patch(
            detail_url,
            {
                "title": "Zero-Shot Detection v2",
                "authors_data": [
                    {"author_name": "External First", "member": None},
                    {"author_name": "Alice A", "member": alice.id},
                    {"author_name": "Bob B", "member": bob.id},
                ],
            },
            format="json",
        )
        assert upd.status_code == 200
        assert upd.data["title"] == "Zero-Shot Detection v2"
        assert [a["author_name"] for a in upd.data["authors"]] == [
            "External First",
            "Alice A",
            "Bob B",
        ]

        # Linked co-author Bob can now edit
        api_client.force_login(bob)
        assert api_client.patch(detail_url, {"venue": "TPAMI"}, format="json").status_code == 200

        # Director can delete
        api_client.force_login(director)
        assert api_client.delete(detail_url).status_code == 204

    def test_publication_filters_and_filtered_bibtex(self, api_client, sample_publication):
        from apps.teams.models import Team

        t1 = Team.objects.create(name="Edge AI", slug="edge-ai", acronym="EAI")
        t2 = Team.objects.create(name="Networks", slug="networks", acronym="NET")
        sample_publication.teams.add(t1)

        other = Publication.objects.create(
            title="6G Routing",
            publication_type=PublicationType.JOURNAL,
            year=2024,
        )
        other.teams.add(t2)
        PublicationAuthor.objects.create(publication=other, author_name="Zed, Marc", order=1)

        url = reverse("publication-list")
        assert len(api_client.get(url, {"team": "edge-ai"}).data["results"]) == 1
        assert len(api_client.get(url, {"team": str(t2.id)}).data["results"]) == 1
        assert len(api_client.get(url, {"author": "benali"}).data["results"]) == 1
        assert len(api_client.get(url, {"year": "2024"}).data["results"]) == 1
        assert len(api_client.get(url, {"type": "conference"}).data["results"]) == 1
        assert len(api_client.get(url, {"year": "notanumber"}).data["results"]) == 2

        bib = api_client.get(reverse("publication-bibtex-list"), {"year": "2024"}).data["bibtex"]
        assert "6G Routing" in bib
        assert "Deep Learning" not in bib
