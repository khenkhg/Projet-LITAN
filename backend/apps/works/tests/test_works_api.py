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

        # Owner can update their own work
        detail = reverse("work-detail", args=[res.data["id"]])
        res2 = api_client.patch(detail, {"title": "Updated Title"}, format="json")
        assert res2.status_code == 200
        assert res2.data["title"] == "Updated Title"

    def test_owner_cannot_reassign_member_on_patch_or_put(self, api_client, users):
        work = MemberWork.objects.create(
            member=users["approved"],
            category=WorkCategory.PROJECT,
            title="Alice Project",
            visibility=VisibilityLevel.PUBLIC,
        )
        detail = reverse("work-detail", args=[work.id])
        api_client.force_login(users["approved"])

        # PATCH attempt to reassign member to another approved user
        res_patch = api_client.patch(detail, {"member": users["other"].id}, format="json")
        work.refresh_from_db()
        assert work.member_id == users["approved"].id
        assert res_patch.status_code in (200, 400, 403)
        if res_patch.status_code == 200:
            assert res_patch.data["member"] == users["approved"].id

        # PUT attempt to reassign member to another approved user
        res_put = api_client.put(
            detail,
            {
                "member": users["other"].id,
                "category": WorkCategory.PROJECT,
                "title": "Alice Project Updated",
                "status": WorkStatus.ONGOING,
                "visibility": VisibilityLevel.PUBLIC,
            },
            format="json",
        )
        work.refresh_from_db()
        assert work.member_id == users["approved"].id
        assert res_put.status_code in (200, 400, 403)
        if res_put.status_code == 200:
            assert res_put.data["member"] == users["approved"].id

        # Owner also cannot create a work assigned to another user
        res_create = api_client.post(
            reverse("work-list"),
            {
                "member": users["other"].id,
                "category": WorkCategory.PROJECT,
                "title": "Spoofed Work",
            },
            format="json",
        )
        assert res_create.status_code == 201
        assert res_create.data["member"] == users["approved"].id

        # Director CAN reassign member on PATCH
        api_client.force_login(users["director"])
        res_dir = api_client.patch(detail, {"member": users["other"].id}, format="json")
        assert res_dir.status_code == 200
        work.refresh_from_db()
        assert work.member_id == users["other"].id

    def test_end_date_before_start_date_rejected(self, api_client, users):
        api_client.force_login(users["approved"])

        # Reject on create
        res = api_client.post(
            reverse("work-list"),
            {
                "category": WorkCategory.PROJECT,
                "title": "Invalid Dates Project",
                "start_date": "2026-06-01",
                "end_date": "2026-05-01",
            },
            format="json",
        )
        assert res.status_code == 400
        assert "end_date" in res.data

        # Allow equal dates
        res_ok = api_client.post(
            reverse("work-list"),
            {
                "category": WorkCategory.PROJECT,
                "title": "Valid Dates Project",
                "start_date": "2026-06-01",
                "end_date": "2026-06-01",
            },
            format="json",
        )
        assert res_ok.status_code == 201
        detail = reverse("work-detail", args=[res_ok.data["id"]])

        # Reject partial PATCH setting end_date earlier than stored start_date
        res_bad_end = api_client.patch(detail, {"end_date": "2026-05-31"}, format="json")
        assert res_bad_end.status_code == 400
        assert "end_date" in res_bad_end.data

        # Reject partial PATCH setting start_date later than stored end_date
        res_bad_start = api_client.patch(detail, {"start_date": "2026-06-02"}, format="json")
        assert res_bad_start.status_code == 400
        assert "end_date" in res_bad_start.data

    def test_filter_by_member_and_mine_with_pagination(self, api_client, users):
        # Create 22 works for director and 2 works for other approved member
        for i in range(22):
            MemberWork.objects.create(
                member=users["director"],
                category=WorkCategory.PROJECT,
                title=f"Director Work {i}",
                visibility=VisibilityLevel.PUBLIC if i % 2 == 0 else VisibilityLevel.PRIVATE,
                order=i,
            )
        other_pub = MemberWork.objects.create(
            member=users["other"],
            category=WorkCategory.INTERNSHIP,
            title="Other Public",
            visibility=VisibilityLevel.PUBLIC,
        )
        other_priv = MemberWork.objects.create(
            member=users["other"],
            category=WorkCategory.SUPERVISION,
            title="Other Private",
            visibility=VisibilityLevel.PRIVATE,
        )

        # Director using ?mine=1 sees ONLY their own 22 works across 2 pages
        api_client.force_login(users["director"])
        res_p1 = api_client.get(reverse("work-list"), {"mine": "1"})
        assert res_p1.status_code == 200
        assert res_p1.data["count"] == 22
        assert len(res_p1.data["results"]) == 20
        assert res_p1.data["next"] is not None
        assert all(w["member"] == users["director"].id for w in res_p1.data["results"])

        res_p2 = api_client.get(reverse("work-list"), {"mine": "1", "page": "2"})
        assert res_p2.status_code == 200
        assert len(res_p2.data["results"]) == 2
        assert all(w["member"] == users["director"].id for w in res_p2.data["results"])

        # ?member=<id> respects Law 18-07 privacy for visitors
        api_client.logout()
        res_vis = api_client.get(reverse("work-list"), {"member": str(users["other"].id)})
        assert res_vis.status_code == 200
        assert [w["id"] for w in res_vis.data["results"]] == [other_pub.id]
        assert other_priv.id not in [w["id"] for w in res_vis.data["results"]]

        # ?mine=1 for visitor returns empty list
        res_vis_mine = api_client.get(reverse("work-list"), {"mine": "1"})
        assert res_vis_mine.status_code == 200
        assert res_vis_mine.data["count"] == 0

    def test_permissions_for_other_member_visitor_and_pending(self, api_client, users):
        work = MemberWork.objects.create(
            member=users["approved"],
            category=WorkCategory.PROJECT,
            title="Alice Protected Work",
            visibility=VisibilityLevel.PUBLIC,
        )
        list_url = reverse("work-list")
        detail_url = reverse("work-detail", args=[work.id])
        payload = {"category": WorkCategory.PROJECT, "title": "Unauthorized Work"}

        # Visitor cannot create, edit, or delete
        api_client.logout()
        assert api_client.post(list_url, payload, format="json").status_code in (401, 403)
        assert api_client.patch(detail_url, {"title": "Hacked"}, format="json").status_code in (401, 403)
        assert api_client.put(detail_url, payload, format="json").status_code in (401, 403)
        assert api_client.delete(detail_url).status_code in (401, 403)

        # Pending user cannot create, edit, or delete
        api_client.force_login(users["pending"])
        assert api_client.post(list_url, payload, format="json").status_code == 403
        assert api_client.patch(detail_url, {"title": "Hacked"}, format="json").status_code == 403
        assert api_client.put(detail_url, payload, format="json").status_code == 403
        assert api_client.delete(detail_url).status_code == 403

        # Other approved member cannot edit or delete Alice's work
        api_client.force_login(users["other"])
        assert api_client.patch(detail_url, {"title": "Hacked"}, format="json").status_code == 403
        assert api_client.put(detail_url, payload, format="json").status_code == 403
        assert api_client.delete(detail_url).status_code == 403

        # Work remains unchanged
        work.refresh_from_db()
        assert work.title == "Alice Protected Work"
