import pytest
from django.urls import reverse
from rest_framework.test import APIClient
from apps.accounts.models import User, AccountStatus
from apps.useful_links.models import UsefulLink


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def admin_user():
    return User.objects.create(
        email="admin@estin.dz", username="admin@estin.dz",
        status=AccountStatus.APPROVED, is_site_admin=True,
    )


@pytest.fixture
def member():
    return User.objects.create(
        email="mem@estin.dz", username="mem@estin.dz", status=AccountStatus.APPROVED
    )


@pytest.fixture
def pending():
    return User.objects.create(
        email="pen@estin.dz", username="pen@estin.dz", status=AccountStatus.PENDING
    )


@pytest.mark.django_db
class TestUsefulLinksAPI:
    def test_visibility_and_admin_crud(self, api_client, admin_user, member, pending):
        pub = UsefulLink.objects.create(title="IEEE", url="https://ieeexplore.ieee.org", is_internal=False)
        internal = UsefulLink.objects.create(title="Intranet", url="https://intranet.estin.dz", is_internal=True)

        # Visitor sees only public links
        assert [l["id"] for l in api_client.get(reverse("useful-link-list")).data["results"]] == [pub.id]

        # Pending user ALSO sees only public links
        api_client.force_login(pending)
        assert [l["id"] for l in api_client.get(reverse("useful-link-list")).data["results"]] == [pub.id]

        # Approved member sees both public and internal, cannot edit
        api_client.force_login(member)
        ids = [l["id"] for l in api_client.get(reverse("useful-link-list")).data["results"]]
        assert set(ids) == {pub.id, internal.id}
        assert api_client.post(
            reverse("useful-link-list"), {"title": "No", "url": "https://example.com"}, format="json"
        ).status_code == 403

        # Admin can create, update, delete
        api_client.force_login(admin_user)
        create_res = api_client.post(
            reverse("useful-link-list"),
            {"title": "DBLP", "url": "https://dblp.org", "category": "Bibliothèques"},
            format="json",
        )
        assert create_res.status_code == 201
        assert api_client.delete(reverse("useful-link-detail", args=[create_res.data["id"]])).status_code == 204
