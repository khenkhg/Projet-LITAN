import pytest
from django.urls import reverse
from rest_framework.test import APIClient
from apps.accounts.models import User, AccountStatus
from apps.teams.models import Team
from apps.news.models import News


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def director():
    return User.objects.create(
        email="dir@estin.dz", username="dir@estin.dz",
        status=AccountStatus.APPROVED, is_director=True,
    )


@pytest.fixture
def team_a():
    return Team.objects.create(name="Team A", slug="team-a", acronym="TA")


@pytest.fixture
def team_b():
    return Team.objects.create(name="Team B", slug="team-b", acronym="TB")


@pytest.fixture
def leader_a(team_a):
    u = User.objects.create(
        email="lead_a@estin.dz", username="lead_a@estin.dz", status=AccountStatus.APPROVED
    )
    team_a.leader = u
    team_a.save()
    return u


@pytest.fixture
def regular_member():
    return User.objects.create(
        email="member@estin.dz", username="member@estin.dz", status=AccountStatus.APPROVED
    )


@pytest.mark.django_db
class TestNewsAPI:
    def test_visibility_and_team_leader_permissions(
        self, api_client, director, leader_a, regular_member, team_a, team_b
    ):
        pub_news = News.objects.create(
            title="Public News", slug="public-news", content="Hello", team=team_a, is_published=True
        )
        draft_news = News.objects.create(
            title="Draft News", slug="draft-news", content="Hidden", team=team_a, is_published=False
        )

        # Visitor sees only published news
        res = api_client.get(reverse("news-list"))
        assert res.status_code == 200
        assert [n["slug"] for n in res.data["results"]] == [pub_news.slug]

        # Regular member cannot create news
        api_client.force_login(regular_member)
        assert api_client.post(
            reverse("news-list"),
            {"title": "No", "content": "Nope", "team_id": team_a.id},
            format="json",
        ).status_code == 403

        # Team leader can create news for own team, NOT lab-wide or another team
        api_client.force_login(leader_a)
        assert api_client.post(
            reverse("news-list"),
            {"title": "Team A Event", "content": "Details", "team_id": team_a.id},
            format="json",
        ).status_code == 201
        assert api_client.post(
            reverse("news-list"),
            {"title": "Wrong Team", "content": "Details", "team_id": team_b.id},
            format="json",
        ).status_code == 400
        assert api_client.post(
            reverse("news-list"),
            {"title": "Lab Wide", "content": "Details", "team_id": None},
            format="json",
        ).status_code == 400

        # Team leader sees own team's unpublished news
        slugs = [n["slug"] for n in api_client.get(reverse("news-list")).data["results"]]
        assert draft_news.slug in slugs

        # Team leader cannot call director toggle-publish moderation action
        assert api_client.post(
            reverse("news-toggle-publish", args=[pub_news.slug])
        ).status_code == 403

        # Director can create lab-wide news and toggle publish status
        api_client.force_login(director)
        lab_res = api_client.post(
            reverse("news-list"),
            {"title": "Lab Announcement", "content": "Official", "team_id": None},
            format="json",
        )
        assert lab_res.status_code == 201
        assert lab_res.data["team_id"] is None

        toggle_res = api_client.post(reverse("news-toggle-publish", args=[pub_news.slug]))
        assert toggle_res.status_code == 200
        assert toggle_res.data["is_published"] is False
