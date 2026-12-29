import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, MemberType, User
from apps.lab_settings.models import LabSettings
from apps.teams.models import Team


def _seed_settings():
    obj = LabSettings.get()
    obj.name = "Laboratoire LITAN"
    obj.presentation = "Présentation officielle."
    obj.contact_email = "litan@estin.dz"
    obj.contact_phone = "+213 34 00 00 00"
    obj.address = "ESTIN, Béjaïa"
    obj.map_embed_url = "https://example.org/map"
    obj.save()
    return obj


def _make_users():
    leader = User.objects.create_user(
        username="ls_leader",
        email="ls_leader@estin.dz",
        status=AccountStatus.APPROVED,
        member_type=MemberType.PERMANENT,
    )
    Team.objects.create(name="Équipe Paramètres", slug="ls-team", acronym="LS", leader=leader)
    return {
        "director": User.objects.create_user(
            username="ls_dir",
            email="ls_dir@estin.dz",
            status=AccountStatus.APPROVED,
            is_director=True,
        ),
        "site_admin": User.objects.create_user(
            username="ls_admin",
            email="ls_admin@estin.dz",
            status=AccountStatus.APPROVED,
            is_site_admin=True,
        ),
        "pending_director": User.objects.create_user(
            username="ls_pdir",
            email="ls_pdir@estin.dz",
            status=AccountStatus.PENDING,
            is_director=True,
        ),
        "rejected_director": User.objects.create_user(
            username="ls_rdir",
            email="ls_rdir@estin.dz",
            status=AccountStatus.REJECTED,
            is_director=True,
        ),
        "member": User.objects.create_user(
            username="ls_member",
            email="ls_member@estin.dz",
            status=AccountStatus.APPROVED,
            member_type=MemberType.PERMANENT,
        ),
        "leader": leader,
        "pending": User.objects.create_user(
            username="ls_pending",
            email="ls_pending@estin.dz",
            status=AccountStatus.PENDING,
        ),
        "rejected": User.objects.create_user(
            username="ls_rejected",
            email="ls_rejected@estin.dz",
            status=AccountStatus.REJECTED,
        ),
    }


@pytest.mark.django_db
def test_lab_settings_returns_presentation_and_contact():
    _seed_settings()

    res = APIClient().get(reverse("lab-settings"))
    assert res.status_code == 200
    assert res.data["name"] == "Laboratoire LITAN"
    assert res.data["presentation"] == "Présentation officielle."
    assert res.data["contact_email"] == "litan@estin.dz"
    assert res.data["contact_phone"] == "+213 34 00 00 00"
    assert res.data["address"] == "ESTIN, Béjaïa"
    assert res.data["map_embed_url"] == "https://example.org/map"


@pytest.mark.django_db
def test_director_and_site_admin_partial_update_preserves_other_fields():
    _seed_settings()
    users = _make_users()
    url = reverse("lab-settings")

    # Director updates ONLY presentation — other fields must stay unchanged
    dir_client = APIClient()
    dir_client.force_authenticate(user=users["director"])
    res1 = dir_client.patch(url, {"presentation": "Nouvelle présentation."}, format="json")
    assert res1.status_code == 200
    assert res1.data["presentation"] == "Nouvelle présentation."
    assert res1.data["name"] == "Laboratoire LITAN"
    assert res1.data["contact_email"] == "litan@estin.dz"
    assert res1.data["contact_phone"] == "+213 34 00 00 00"
    assert res1.data["address"] == "ESTIN, Béjaïa"
    assert res1.data["map_embed_url"] == "https://example.org/map"

    # Site admin updates ONLY contact_phone — presentation & rest stay unchanged
    admin_client = APIClient()
    admin_client.force_authenticate(user=users["site_admin"])
    res2 = admin_client.patch(url, {"contact_phone": "+213 34 11 22 33"}, format="json")
    assert res2.status_code == 200
    assert res2.data["contact_phone"] == "+213 34 11 22 33"
    assert res2.data["presentation"] == "Nouvelle présentation."
    assert res2.data["contact_email"] == "litan@estin.dz"


@pytest.mark.django_db
def test_unauthorized_users_cannot_update_lab_settings():
    _seed_settings()
    users = _make_users()
    url = reverse("lab-settings")

    anon = APIClient()
    assert anon.patch(url, {"name": "Hacked"}, format="json").status_code in (401, 403)
    assert anon.put(url, {"name": "Hacked"}, format="json").status_code in (401, 403)

    for role in ("pending", "rejected", "member", "leader", "pending_director", "rejected_director"):
        client = APIClient()
        client.force_authenticate(user=users[role])
        assert client.patch(url, {"name": "Hacked"}, format="json").status_code == 403
        assert client.put(url, {"name": "Hacked"}, format="json").status_code == 403

    obj = LabSettings.get()
    assert obj.name == "Laboratoire LITAN"


@pytest.mark.django_db
def test_lab_settings_validates_map_url_email_and_name():
    _seed_settings()
    users = _make_users()
    url = reverse("lab-settings")

    client = APIClient()
    client.force_authenticate(user=users["director"])

    # Reject non-https map embed URLs
    for bad_url in (
        "http://example.org/map",
        "javascript:alert(1)",
        "data:text/html,<h1>Hi</h1>",
        "ftp://example.org/map",
        "not-a-url",
    ):
        res = client.patch(url, {"map_embed_url": bad_url}, format="json")
        assert res.status_code == 400, f"Expected 400 for {bad_url}"
        assert "map_embed_url" in res.data

    # Reject invalid email
    res_email = client.patch(url, {"contact_email": "not-an-email"}, format="json")
    assert res_email.status_code == 400
    assert "contact_email" in res_email.data

    # Reject blank name
    res_name = client.patch(url, {"name": "   "}, format="json")
    assert res_name.status_code == 400
    assert "name" in res_name.data

    # Allow valid https map embed URL and clearing it with empty string
    res_ok = client.patch(url, {"map_embed_url": "https://www.openstreetmap.org/export/embed.html"}, format="json")
    assert res_ok.status_code == 200
    assert res_ok.data["map_embed_url"] == "https://www.openstreetmap.org/export/embed.html"

    res_clear = client.patch(url, {"map_embed_url": ""}, format="json")
    assert res_clear.status_code == 200
    assert res_clear.data["map_embed_url"] == ""
