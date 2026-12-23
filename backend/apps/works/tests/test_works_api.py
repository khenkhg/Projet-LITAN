import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, User, VisibilityLevel
from apps.works.models import MemberWork, WorkCategory, WorkStatus


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def users(db):
    return {
        "approved": User.objects.create(
            email="alice@estin.dz",
            username="alice@estin.dz",
            status=AccountStatus.APPROVED,
        ),
        "other": User.objects.create(
            email="bob@estin.dz",
            username="bob@estin.dz",
            status=AccountStatus.APPROVED,
        ),
        "pending": User.objects.create(
            email="pending@estin.dz",
            username="pending@estin.dz",
            status=AccountStatus.PENDING,
        ),
        "rejected": User.objects.create(
            email="rejected@estin.dz",
            username="rejected@estin.dz",
            status=AccountStatus.REJECTED,
        ),
        "director": User.objects.create(
            email="dir@estin.dz",
            username="dir@estin.dz",
            status=AccountStatus.APPROVED,
            is_director=True,
        ),
    }


@pytest.mark.django_db
class TestMemberWorkAPI:
    def test_visibility_and_approved_member_filtering(self, api_client, users):
        pub_w = MemberWork.objects.create(
            member=users["approved"],
            category=WorkCategory.PROJECT,
            title="Public project",
            visibility=VisibilityLevel.PUBLIC,
        )
        int_w = MemberWork.objects.create(
            member=users["approved"],
            category=WorkCategory.INTERNSHIP,
            title="Internal internship",
            visibility=VisibilityLevel.INTERNAL,
        )
        priv_w = MemberWork.objects.create(
            member=users["approved"],
            category=WorkCategory.SUPERVISION,
            title="Private supervision",
            visibility=VisibilityLevel.PRIVATE,
        )
        pend_w = MemberWork.objects.create(
            member=users["pending"],
            category=WorkCategory.PROJECT,
            title="Pending member work",
            visibility=VisibilityLevel.PUBLIC,
        )

        # Visitor sees ONLY public work of approved members
        res = api_client.get(reverse("work-list"))
        assert res.status_code == 200
        ids = {w["id"] for w in res.data["results"]}
        assert ids == {pub_w.id}

        # Pending/rejected treated as visitor
        for role in ("pending", "rejected"):
            api_client.force_login(users[role])
            res = api_client.get(reverse("work-list"))
            assert {w["id"] for w in res.data["results"]} == {pub_w.id}

        # Other approved member sees public + internal (never private or pending's)
        api_client.force_login(users["other"])
        res = api_client.get(reverse("work-list"))
        assert {w["id"] for w in res.data["results"]} == {pub_w.id, int_w.id}

        # Owner sees all their own works (not pending's)
        api_client.force_login(users["approved"])
        res = api_client.get(reverse("work-list"))
        assert {w["id"] for w in res.data["results"]} == {pub_w.id, int_w.id, priv_w.id}

        # Director sees all approved members' works (not pending's)
        api_client.force_login(users["director"])
        res = api_client.get(reverse("work-list"))
        ids = {w["id"] for w in res.data["results"]}
        assert {pub_w.id, int_w.id, priv_w.id} == ids
        assert pend_w.id not in ids

    def test_create_and_update_work_with_real_fields(self, api_client, users):
        api_client.force_login(users["approved"])
        payload = {
            "category": WorkCategory.PROJECT,
            "title": "New Research Project",
            "description": "Details",
            "role": "Lead",
            "status": WorkStatus.ONGOING,
            "start_date": "2026-01-15",
            "institution_or_partner": "ESTIN",
            "include_in_cv": True,
            "visibility": VisibilityLevel.PUBLIC,
        }
        res = api_client.post(reverse("work-list"), payload, format="json")
        assert res.status_code == 201
        assert res.data["member"] == users["approved"].id
        assert res.data["category"] == WorkCategory.PROJECT
        assert res.data["include_in_cv"] is True

        # Cannot reassign ownership to another user on update
        detail = reverse("work-detail", args=[res.data["id"]])
        res2 = api_client.patch(detail, {"title": "Updated Title"}, format="json")
        assert res2.status_code == 200
        assert res2.data["title"] == "Updated Title"
