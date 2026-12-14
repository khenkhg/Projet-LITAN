import pytest
from django.urls import reverse
from rest_framework.test import APIClient
from apps.accounts.models import User, AccountStatus
from apps.teams.models import Team, TeamMembership, TeamSlugRedirect


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def director(db):
    return User.objects.create_user(
        email="director@estin.dz",
        username="director@estin.dz",
        first_name="Directeur",
        last_name="Labo",
        status=AccountStatus.APPROVED,
        is_director=True,
    )


@pytest.fixture
def team_leader(db):
    return User.objects.create_user(
        email="leader@estin.dz",
        username="leader@estin.dz",
        first_name="Chef",
        last_name="Equipe",
        status=AccountStatus.APPROVED,
    )


@pytest.fixture
def member(db):
    return User.objects.create_user(
        email="member_team@estin.dz",
        username="member_team@estin.dz",
        first_name="Membre",
        last_name="Simple",
        status=AccountStatus.APPROVED,
    )


@pytest.fixture
def team(db, team_leader, member):
    t = Team.objects.create(
        name="Intelligence Artificielle",
        slug="ia",
        acronym="IA",
        description="Recherche en IA avancée.",
        research_axes=["NLP", "Vision par Ordinateur"],
        leader=team_leader,
    )
    TeamMembership.objects.create(team=t, user=member, role_in_team="Chercheur")
    return t


@pytest.mark.django_db
class TestTeamsPublicAccess:
    def test_visitor_can_list_teams(self, api_client, team):
        url = reverse("team-list")
        response = api_client.get(url)
        assert response.status_code == 200
        items = response.data.get("results", response.data)
        assert len(items) >= 1
        assert items[0]["slug"] == "ia"
        assert items[0]["leader_name"] == "Chef Equipe"

    def test_visitor_can_view_team_detail_with_members(self, api_client, team, member):
        url = reverse("team-detail", kwargs={"slug": team.slug})
        response = api_client.get(url)
        assert response.status_code == 200
        data = response.data
        assert data["name"] == "Intelligence Artificielle"
        assert data["acronym"] == "IA"
        assert len(data["members"]) == 1
        assert data["members"][0]["full_name"] == "Membre Simple"


@pytest.mark.django_db
class TestTeamsManagementPermissions:
    def test_visitor_cannot_create_team(self, api_client):
        url = reverse("team-list")
        response = api_client.post(url, {"name": "Test", "slug": "test"}, format="json")
        assert response.status_code in (401, 403)

    def test_member_cannot_create_team(self, api_client, member):
        api_client.force_login(member)
        url = reverse("team-list")
        response = api_client.post(url, {"name": "Test", "slug": "test"}, format="json")
        assert response.status_code == 403

    def test_director_can_create_team(self, api_client, director, team_leader):
        api_client.force_login(director)
        url = reverse("team-list")
        response = api_client.post(
            url,
            {
                "name": "Systèmes Distribués",
                "slug": "sd",
                "acronym": "SD",
                "description": "Cloud et Edge computing.",
                "research_axes": ["Cloud", "IoT"],
                "leader_id": team_leader.id,
            },
            format="json",
        )
        assert response.status_code == 201
        assert response.data["name"] == "Systèmes Distribués"
        assert Team.objects.filter(slug="sd").exists()

    def test_team_leader_can_update_description_and_axes(self, api_client, team_leader, team):
        api_client.force_login(team_leader)
        url = reverse("team-detail", kwargs={"slug": team.slug})
        response = api_client.patch(
            url,
            {
                "description": "Nouvelle description mise à jour par le chef.",
                "research_axes": ["Deep Learning", "Generative AI"],
            },
            format="json",
        )
        assert response.status_code == 200
        team.refresh_from_db()
        assert team.description == "Nouvelle description mise à jour par le chef."
        assert "Generative AI" in team.research_axes

    def test_team_leader_cannot_change_name_or_slug(self, api_client, team_leader, team):
        api_client.force_login(team_leader)
        url = reverse("team-detail", kwargs={"slug": team.slug})
        response = api_client.patch(
            url,
            {"name": "Piratage Nom Équipe", "slug": "hacked-ia"},
            format="json",
        )
        assert response.status_code == 403

    def test_other_member_cannot_update_team(self, api_client, member, team):
        api_client.force_login(member)
        url = reverse("team-detail", kwargs={"slug": team.slug})
        response = api_client.patch(
            url,
            {"description": "Tentative de modification non autorisée."},
            format="json",
        )
        assert response.status_code == 403

    def test_director_can_rename_team_and_slug_redirect_is_created(self, api_client, director, team):
        api_client.force_login(director)
        url = reverse("team-detail", kwargs={"slug": team.slug})
        response = api_client.patch(
            url,
            {"slug": "ia-renommee", "name": "IA Renommée"},
            format="json",
        )
        assert response.status_code == 200
        team.refresh_from_db()
        assert team.slug == "ia-renommee"

        # Check TeamSlugRedirect record was created
        redirect = TeamSlugRedirect.objects.get(old_slug="ia")
        assert redirect.team == team

        # Test TeamSlugRedirectView endpoint
        redirect_url = reverse("team-slug-redirect", kwargs={"old_slug": "ia"})
        redirect_res = api_client.get(redirect_url)
        assert redirect_res.status_code == 200
        assert redirect_res.data["is_redirect"] is True
        assert redirect_res.data["target_slug"] == "ia-renommee"

    def test_director_can_merge_teams(self, api_client, director, team, team_leader):
        target_team = Team.objects.create(
            name="Science des Données",
            slug="data-science",
            acronym="DS",
        )

        api_client.force_login(director)
        merge_url = reverse("team-merge-into", kwargs={"slug": team.slug})
        response = api_client.post(
            merge_url,
            {"target_team_id": target_team.id, "keep_source_leader": True},
            format="json",
        )
        assert response.status_code == 200

        # Old team is deleted, target team has new leader and membership
        assert not Team.objects.filter(slug="ia").exists()
        target_team.refresh_from_db()
        assert target_team.leader == team_leader

        # Old slug redirects to data-science
        redirect_url = reverse("team-slug-redirect", kwargs={"old_slug": "ia"})
        redirect_res = api_client.get(redirect_url)
        assert redirect_res.status_code == 200
        assert redirect_res.data["target_slug"] == "data-science"
