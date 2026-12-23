import pytest
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, MemberType, User
from apps.useful_links.models import UsefulLink


@pytest.mark.django_db
class TestUsefulLinksAPI:
    def test_internal_links_visible_only_to_approved_members(self):
        public_link = UsefulLink.objects.create(
            title="IEEE Xplore",
            url="https://ieeexplore.ieee.org/",
            category="Bibliothèques",
            is_internal=False,
            order=1,
        )
        internal_link = UsefulLink.objects.create(
            title="Intranet LITAN",
            url="https://intranet.estin.dz/",
            category="Interne",
            is_internal=True,
            order=2,
        )

        pending_user = User.objects.create_user(
            username="pending_link",
            email="pending_link@estin.dz",
            status=AccountStatus.PENDING,
        )
        rejected_user = User.objects.create_user(
            username="rejected_link",
            email="rejected_link@estin.dz",
            status=AccountStatus.REJECTED,
        )
        approved_user = User.objects.create_user(
            username="approved_link",
            email="approved_link@estin.dz",
            status=AccountStatus.APPROVED,
            member_type=MemberType.PERMANENT,
        )

        # Visitor, pending, and rejected only see public links and get 404 on internal detail
        for user in (None, pending_user, rejected_user):
            client = APIClient()
            if user is not None:
                client.force_authenticate(user=user)
            resp = client.get("/api/useful-links/")
            assert resp.status_code == 200
            ids = [item["id"] for item in resp.data["results"]]
            assert ids == [public_link.id]

            detail_internal = client.get(f"/api/useful-links/{internal_link.id}/")
            assert detail_internal.status_code == 404

        # Approved member sees both public and internal links
        member_client = APIClient()
        member_client.force_authenticate(user=approved_user)
        resp = member_client.get("/api/useful-links/")
        assert resp.status_code == 200
        ids = {item["id"] for item in resp.data["results"]}
        assert ids == {public_link.id, internal_link.id}

        detail_internal = member_client.get(f"/api/useful-links/{internal_link.id}/")
        assert detail_internal.status_code == 200
        assert detail_internal.data["is_internal"] is True
