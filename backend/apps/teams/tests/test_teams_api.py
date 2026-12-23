import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.teams.models import Team, TeamSlugRedirect


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestTeamSlugRedirectAPI:
    def test_old_slug_redirects_via_model_publicly(self, api_client):
        team = Team.objects.create(name="Systèmes Intelligents", slug="si-new")
        TeamSlugRedirect.objects.create(old_slug="si-old", team=team)

        url = reverse("team-slug-redirect", args=["si-old"])
        res = api_client.get(url)
        assert res.status_code == 200
        assert res.data["slug"] == "si-new"
        assert res.data["name"] == "Systèmes Intelligents"
        assert res.data["redirected"] is True

    def test_current_slug_resolves_without_redirect(self, api_client):
        Team.objects.create(name="Réseaux", slug="reseaux")
        res = api_client.get(reverse("team-slug-redirect", args=["reseaux"]))
        assert res.status_code == 200
        assert res.data["slug"] == "reseaux"
        assert res.data["redirected"] is False

    def test_unknown_slug_returns_404(self, api_client):
        res = api_client.get(reverse("team-slug-redirect", args=["does-not-exist"]))
        assert res.status_code == 404

    def test_team_leader_serialized_safely_without_email(self, api_client):
        from apps.accounts.models import AccountStatus, User

        leader = User.objects.create(
            email="leader@estin.dz",
            username="leader@estin.dz",
            first_name="Nadia",
            last_name="Amrani",
            status=AccountStatus.APPROVED,
        )
        team = Team.objects.create(name="Cloud", slug="cloud", leader=leader)
        res = api_client.get(reverse("team-detail", args=[team.id]))
        assert res.status_code == 200
        assert res.data["leader"]["full_name"] == "Nadia Amrani"
        assert "email" not in res.data["leader"]
        assert "slug" in res.data["leader"]

    def test_unapproved_leader_hidden_on_team(self, api_client):
        from apps.accounts.models import AccountStatus, User

        pending_leader = User.objects.create(
            email="pleader@estin.dz",
            username="pleader@estin.dz",
            status=AccountStatus.PENDING,
        )
        team = Team.objects.create(name="Bio", slug="bio", leader=pending_leader)
        res = api_client.get(reverse("team-detail", args=[team.id]))
        assert res.status_code == 200
        assert res.data["leader"] is None
