from unittest.mock import patch, MagicMock
import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import User, AccountStatus
from apps.teams.models import Team, TeamMembership
from apps.publications.models import Publication, PublicationAuthor, PublicationType


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def director():
    return User.objects.create(
        email="dir@estin.dz",
        username="dir@estin.dz",
        first_name="Ali",
        last_name="Director",
        status=AccountStatus.APPROVED,
        is_director=True,
    )


@pytest.fixture
def team_a():
    return Team.objects.create(name="IA & Data", slug="ia-data", acronym="IAD")


@pytest.fixture
def team_b():
    return Team.objects.create(name="Réseaux", slug="reseaux", acronym="RES")


@pytest.fixture
def member_a(team_a):
    user = User.objects.create(
        email="alice@estin.dz",
        username="alice@estin.dz",
        first_name="Alice",
        last_name="Ben",
        status=AccountStatus.APPROVED,
    )
    TeamMembership.objects.create(team=team_a, user=user, role_in_team="Chercheur")
    return user


@pytest.fixture
def member_b(team_b):
    user = User.objects.create(
        email="bob@estin.dz",
        username="bob@estin.dz",
        first_name="Bob",
        last_name="Karim",
        status=AccountStatus.APPROVED,
    )
    TeamMembership.objects.create(team=team_b, user=user, role_in_team="Doctorant")
    return user


@pytest.fixture
def pending_user():
    return User.objects.create(
        email="pending@estin.dz",
        username="pending@estin.dz",
        first_name="Pen",
        last_name="Ding",
        status=AccountStatus.PENDING,
    )


@pytest.mark.django_db
class TestPublicationsCRUDAndPermissions:
    def test_visitor_can_browse_but_cannot_create(self, api_client):
        res = api_client.get(reverse("publication-list"))
        assert res.status_code == 200

        res_post = api_client.post(
            reverse("publication-list"),
            {"title": "Test", "publication_type": "journal", "year": 2026},
            format="json",
        )
        assert res_post.status_code in (401, 403)

    def test_pending_user_cannot_create_publication(self, api_client, pending_user):
        api_client.force_login(pending_user)
        res = api_client.post(
            reverse("publication-list"),
            {"title": "Blocked", "publication_type": "journal", "year": 2026},
            format="json",
        )
        assert res.status_code == 403

    def test_create_snapshots_teams_from_authors_and_normalizes_blank_doi(
        self, api_client, member_a, team_a, team_b
    ):
        api_client.force_login(member_a)
        payload = {
            "title": "Deep Learning at ESTIN",
            "publication_type": "journal",
            "year": 2026,
            "venue": "IEEE Access",
            "doi": "   ",
            "authors": [
                {"author_name": "Alice Ben", "member": member_a.id, "order": 1},
                {"author_name": "External Coauthor", "member": None, "order": 2},
            ],
        }
        res = api_client.post(reverse("publication-list"), payload, format="json")
        assert res.status_code == 201
        assert res.data["doi"] is None
        assert [t["slug"] for t in res.data["teams"]] == [team_a.slug]

        # Creating a second publication with blank DOI also works (NULL != NULL)
        payload2 = {
            "title": "Second Paper No DOI",
            "publication_type": "conference",
            "year": 2025,
            "doi": "",
            "authors": [{"author_name": "Alice Ben", "member": member_a.id}],
        }
        res2 = api_client.post(reverse("publication-list"), payload2, format="json")
        assert res2.status_code == 201
        assert res2.data["doi"] is None

        # Moving member_a to team_b must NOT change the first publication's teams snapshot
        TeamMembership.objects.filter(user=member_a).delete()
        TeamMembership.objects.create(team=team_b, user=member_a)
        pub = Publication.objects.get(pk=res.data["id"])
        assert list(pub.teams.values_list("slug", flat=True)) == [team_a.slug]

    def test_cannot_link_pending_user_as_author(self, api_client, member_a, pending_user):
        api_client.force_login(member_a)
        res = api_client.post(
            reverse("publication-list"),
            {
                "title": "Invalid Author",
                "publication_type": "journal",
                "year": 2026,
                "authors": [{"author_name": "Pen Ding", "member": pending_user.id}],
            },
            format="json",
        )
        assert res.status_code == 400

    def test_pending_author_hidden_from_public_response(self, api_client, pending_user):
        pub = Publication.objects.create(title="Legacy Paper", year=2024)
        PublicationAuthor.objects.create(
            publication=pub, member=pending_user, author_name="Pen Ding", order=1
        )
        res = api_client.get(reverse("publication-detail", args=[pub.pk]))
        assert res.status_code == 200
        author_data = res.data["authors"][0]
        assert author_data["member"] is None
        assert author_data["member_id"] is None
        assert author_data["member_slug"] == ""

    def test_edit_permissions(self, api_client, member_a, member_b, director):
        api_client.force_login(member_a)
        create_res = api_client.post(
            reverse("publication-list"),
            {
                "title": "Alice Paper",
                "publication_type": "journal",
                "year": 2026,
                "authors": [{"author_name": "Alice Ben", "member": member_a.id}],
            },
            format="json",
        )
        pub_id = create_res.data["id"]
        url = reverse("publication-detail", args=[pub_id])

        # Unrelated member cannot edit or delete
        api_client.force_login(member_b)
        assert api_client.patch(url, {"title": "Hacked"}, format="json").status_code == 403
        assert api_client.delete(url).status_code == 403

        # Director can edit
        api_client.force_login(director)
        assert api_client.patch(url, {"title": "Director Edit"}, format="json").status_code == 200


@pytest.mark.django_db
class TestPublicationsFilteringAndBibtex:
    def test_filter_by_team_author_year_type(self, api_client, member_a, member_b, team_a, team_b):
        pub1 = Publication.objects.create(
            title="AI Vision", publication_type=PublicationType.JOURNAL, year=2026, venue="Nature"
        )
        pub1.teams.add(team_a)
        PublicationAuthor.objects.create(publication=pub1, member=member_a, author_name="Alice Ben", order=1)

        pub2 = Publication.objects.create(
            title="5G Routing", publication_type=PublicationType.CONFERENCE, year=2024, venue="INFOCOM"
        )
        pub2.teams.add(team_b)
        PublicationAuthor.objects.create(publication=pub2, member=member_b, author_name="Bob Karim", order=1)

        url = reverse("publication-list")
        assert [p["id"] for p in api_client.get(url, {"team": team_a.slug}).data["results"]] == [pub1.id]
        assert [p["id"] for p in api_client.get(url, {"author": member_b.profile.slug}).data["results"]] == [pub2.id]
        assert [p["id"] for p in api_client.get(url, {"year": 2024}).data["results"]] == [pub2.id]
        assert [p["id"] for p in api_client.get(url, {"type": "journal"}).data["results"]] == [pub1.id]

        # Years endpoint
        years_res = api_client.get(reverse("publication-years"))
        assert years_res.status_code == 200
        assert years_res.data == [2026, 2024]

        # Single BibTeX export
        bib_one = api_client.get(reverse("publication-bibtex", args=[pub1.id]))
        assert bib_one.status_code == 200
        content = bib_one.content.decode("utf-8")
        assert "@article{" in content
        assert "AI Vision" in content
        assert "Alice Ben" in content

        # Filtered BibTeX list export
        bib_list = api_client.get(reverse("publication-bibtex-list"), {"year": 2024})
        assert bib_list.status_code == 200
        list_content = bib_list.content.decode("utf-8")
        assert "5G Routing" in list_content
        assert "AI Vision" not in list_content


@pytest.mark.django_db
class TestDOIImport:
    def test_doi_import_requires_approved_member(self, api_client, pending_user):
        url = reverse("publication-doi-import")
        assert api_client.post(url, {"doi": "10.1000/xyz"}, format="json").status_code in (401, 403)
        api_client.force_login(pending_user)
        assert api_client.post(url, {"doi": "10.1000/xyz"}, format="json").status_code == 403

    @patch("apps.publications.crossref.requests.get")
    def test_doi_import_previews_without_saving_and_matches_member(
        self, mock_get, api_client, member_a
    ):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "message": {
                "title": ["Sample Crossref Paper"],
                "type": "journal-article",
                "published-print": {"date-parts": [[2025, 3, 15]]},
                "container-title": ["IEEE Transactions"],
                "volume": "12",
                "issue": "4",
                "page": "10-20",
                "author": [
                    {"given": "Alice", "family": "Ben"},
                    {"given": "External", "family": "Person"},
                ],
            }
        }
        mock_get.return_value = mock_response

        api_client.force_login(member_a)
        res = api_client.post(
            reverse("publication-doi-import"),
            {"doi": "https://doi.org/10.1234/sample"},
            format="json",
        )
        assert res.status_code == 200
        assert res.data["title"] == "Sample Crossref Paper"
        assert res.data["doi"] == "10.1234/sample"
        assert res.data["year"] == 2025
        assert res.data["already_exists"] is False
        assert res.data["authors"][0]["member"] == member_a.id
        assert res.data["authors"][1]["member"] is None
        # Must NOT persist to DB
        assert Publication.objects.count() == 0
