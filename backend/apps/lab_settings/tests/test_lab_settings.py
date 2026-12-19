import pytest
from django.urls import reverse
from rest_framework.test import APIClient
from apps.accounts.models import User, AccountStatus


@pytest.mark.django_db
class TestLabSettingsAPI:
    def test_public_read_and_admin_only_update(self):
        client = APIClient()
        url = reverse("lab-settings")

        # Public GET creates/returns singleton
        res = client.get(url)
        assert res.status_code == 200
        assert res.data["name"] == "Laboratoire LITAN"

        # Visitor cannot patch
        assert client.patch(url, {"name": "Hacked"}, format="json").status_code in (401, 403)

        # Regular member cannot patch
        member = User.objects.create(
            email="m@estin.dz", username="m@estin.dz", status=AccountStatus.APPROVED
        )
        client.force_login(member)
        assert client.patch(url, {"name": "Hacked"}, format="json").status_code == 403

        # Director can update
        director = User.objects.create(
            email="d@estin.dz", username="d@estin.dz",
            status=AccountStatus.APPROVED, is_director=True,
        )
        client.force_login(director)
        patch_res = client.patch(
            url,
            {
                "presentation": "Présentation officielle du laboratoire.",
                "contact_email": "litan@estin.dz",
                "address": "ESTIN, Amizour, Béjaïa",
            },
            format="json",
        )
        assert patch_res.status_code == 200
        assert patch_res.data["contact_email"] == "litan@estin.dz"
