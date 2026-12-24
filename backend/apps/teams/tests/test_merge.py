import pytest

from apps.accounts.models import User
from apps.teams.admin import TeamAdmin
from apps.teams.models import Team, TeamMembership, TeamSlugRedirect

pytestmark = pytest.mark.django_db


def make_team(slug):
    return Team.objects.create(name=slug.upper(), slug=slug, acronym=slug.upper())


def test_merge_keeps_old_links_and_active_members():
    source, target = make_team("source"), make_team("target")
    TeamSlugRedirect.objects.create(old_slug="older", team=source)
    user = User.objects.create_user(username="u", email="u@estin.dz", password="x")
    TeamMembership.objects.create(team=source, user=user, is_active=True)
    TeamMembership.objects.create(team=target, user=user, is_active=False)

    source.merge_into(target)

    assert TeamSlugRedirect.objects.get(old_slug="older").team == target
    assert TeamSlugRedirect.objects.get(old_slug="source").team == target
    assert TeamMembership.objects.get(team=target, user=user).is_active


def test_admin_merge_asks_for_confirmation(client):
    client.force_login(
        User.objects.create_superuser(username="boss", email="boss@estin.dz", password="x")
    )
    a, b = make_team("a"), make_team("b")
    data = {"action": "merge_teams", "_selected_action": [a.pk, b.pk]}
    url = "/admin/teams/team/"

    response = client.post(url, data)
    assert response.status_code == 200
    assert Team.objects.count() == 2

    client.post(url, {**data, "target": b.pk})
    assert list(Team.objects.all()) == [b]


def test_admin_team_can_be_created_without_research_axes():
    form = TeamAdmin.form(data={"name": "New", "slug": "new", "acronym": "NEW"})
    assert form.is_valid(), form.errors
    assert form.save().research_axes == []
