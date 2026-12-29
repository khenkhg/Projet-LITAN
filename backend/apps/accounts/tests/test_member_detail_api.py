import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, MemberProfile, User, VisibilityLevel
from apps.publications.models import Publication, PublicationAuthor, PublicationType
from apps.works.models import MemberWork, WorkCategory


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def member_setup(db):
    alice = User.objects.create(
        email="alice@estin.dz",
        username="alice@estin.dz",
        first_name="Alice",
        last_name="Benali",
        status=AccountStatus.APPROVED,
    )
    bob = User.objects.create(
        email="bob@estin.dz",
        username="bob@estin.dz",
        first_name="Bob",
        last_name="Karim",
        status=AccountStatus.APPROVED,
    )
    pending = User.objects.create(
        email="pending@estin.dz",
        username="pending@estin.dz",
        first_name="Pend",
        last_name="User",
        status=AccountStatus.PENDING,
    )
    rejected = User.objects.create(
        email="rejected@estin.dz",
        username="rejected@estin.dz",
        first_name="Rej",
        last_name="User",
        status=AccountStatus.REJECTED,
    )
    director = User.objects.create(
        email="director@estin.dz",
        username="director@estin.dz",
        first_name="Dir",
        last_name="LITAN",
        status=AccountStatus.APPROVED,
        is_director=True,
    )

    alice_profile, _ = MemberProfile.objects.update_or_create(
        user=alice,
        defaults={
            "slug": "alice-benali",
            "bio": "Public bio text",
            "bio_visibility": VisibilityLevel.PUBLIC,
            "office_location": "Room 204",
            "office_location_visibility": VisibilityLevel.INTERNAL,
            "phone": "+213 555 000 000",
            "phone_visibility": VisibilityLevel.PRIVATE,
            "contact_email": "alice.contact@estin.dz",
            "email_visibility": VisibilityLevel.INTERNAL,
            "research_domains": "AI & NLP",
            "research_domains_visibility": VisibilityLevel.PUBLIC,
            "orcid_id": "0000-0001-2345-6789",
            "website_url": "https://alice.example.com",
            "links_visibility": VisibilityLevel.PUBLIC,
        },
    )
    pending_profile, _ = MemberProfile.objects.update_or_create(
        user=pending, defaults={"slug": "pend-user"}
    )
    rejected_profile, _ = MemberProfile.objects.update_or_create(
        user=rejected, defaults={"slug": "rej-user"}
    )

    return {
        "alice": alice,
        "bob": bob,
        "pending": pending,
        "rejected": rejected,
        "director": director,
        "alice_profile": alice_profile,
        "pending_profile": pending_profile,
        "rejected_profile": rejected_profile,
    }


@pytest.mark.django_db
class TestMemberDetailBySlugAPI:
    def test_visibility_levels_enforced_by_slug(self, api_client, member_setup):
        url = reverse("profile-by-slug", args=["alice-benali"])

        # Visitor sees ONLY public fields; internal/private & *_visibility flags omitted
        api_client.logout()
        res_vis = api_client.get(url)
        assert res_vis.status_code == 200
        assert res_vis.data["bio"] == "Public bio text"
        assert res_vis.data["research_domains"] == "AI & NLP"
        assert res_vis.data["orcid_id"] == "0000-0001-2345-6789"
        assert "office_location" not in res_vis.data
        assert "contact_email" not in res_vis.data
        assert "phone" not in res_vis.data
        assert "bio_visibility" not in res_vis.data
        assert "email" not in res_vis.data["user"]

        # Pending & rejected treated as visitors
        for role in ("pending", "rejected"):
            api_client.force_login(member_setup[role])
            res = api_client.get(url)
            assert res.status_code == 200
            assert "office_location" not in res.data
            assert "contact_email" not in res.data
            assert "phone" not in res.data

        # Another approved member sees internal (not private, not visibility flags)
        api_client.force_login(member_setup["bob"])
        res_mem = api_client.get(url)
        assert res_mem.status_code == 200
        assert res_mem.data["office_location"] == "Room 204"
        assert res_mem.data["contact_email"] == "alice.contact@estin.dz"
        assert "phone" not in res_mem.data
        assert "phone_visibility" not in res_mem.data

        # Owner and director see ALL fields including private & visibility flags
        for role in ("alice", "director"):
            api_client.force_login(member_setup[role])
            res_priv = api_client.get(url)
            assert res_priv.status_code == 200
            assert res_priv.data["phone"] == "+213 555 000 000"
            assert res_priv.data["phone_visibility"] == VisibilityLevel.PRIVATE

    def test_pending_rejected_and_unknown_slugs_return_404(self, api_client, member_setup):
        for slug in ("pend-user", "rej-user", "does-not-exist"):
            res = api_client.get(reverse("profile-by-slug", args=[slug]))
            assert res.status_code == 404

    def test_directory_pagination_returns_all_approved_over_20(self, api_client, member_setup):
        # 3 approved users already exist in fixture (alice, bob, director); add 20 more = 23 total
        for i in range(20):
            u = User.objects.create(
                email=f"extra{i}@estin.dz",
                username=f"extra{i}@estin.dz",
                first_name=f"First{i}",
                last_name=f"Last{i:02d}",
                status=AccountStatus.APPROVED,
            )
            MemberProfile.objects.update_or_create(user=u, defaults={"slug": f"extra-{i}"})

        list_url = reverse("profile-list")
        res_p1 = api_client.get(list_url)
        assert res_p1.status_code == 200
        assert res_p1.data["count"] == 23
        assert len(res_p1.data["results"]) == 20
        assert res_p1.data["next"] is not None

        res_p2 = api_client.get(list_url, {"page": "2"})
        assert res_p2.status_code == 200
        assert len(res_p2.data["results"]) == 3

        all_slugs = {p["slug"] for p in res_p1.data["results"]} | {
            p["slug"] for p in res_p2.data["results"]
        }
        assert len(all_slugs) == 23
        assert "pend-user" not in all_slugs
        assert "rej-user" not in all_slugs

    def test_publications_author_filter_by_user_id_excludes_other_members(self, api_client, member_setup):
        alice = member_setup["alice"]
        bob = member_setup["bob"]

        # Create 22 publications authored by Alice
        alice_pub_ids = set()
        for i in range(22):
            pub = Publication.objects.create(
                title=f"Alice Paper {i}",
                publication_type=PublicationType.JOURNAL,
                year=2025,
            )
            PublicationAuthor.objects.create(
                publication=pub, order=0, author_name="Alice Benali", member=alice
            )
            alice_pub_ids.add(pub.id)

        # Create 2 publications authored ONLY by Bob
        bob_pub_ids = set()
        for i in range(2):
            pub = Publication.objects.create(
                title=f"Bob Paper {i}",
                publication_type=PublicationType.CONFERENCE,
                year=2025,
            )
            PublicationAuthor.objects.create(
                publication=pub, order=0, author_name="Bob Karim", member=bob
            )
            bob_pub_ids.add(pub.id)

        list_url = reverse("publication-list")
        res_p1 = api_client.get(list_url, {"author": str(alice.id)})
        assert res_p1.status_code == 200
        assert res_p1.data["count"] == 22
        assert len(res_p1.data["results"]) == 20
        assert res_p1.data["next"] is not None

        res_p2 = api_client.get(list_url, {"author": str(alice.id), "page": "2"})
        assert res_p2.status_code == 200
        assert len(res_p2.data["results"]) == 2

        returned_ids = {p["id"] for p in res_p1.data["results"]} | {
            p["id"] for p in res_p2.data["results"]
        }
        assert returned_ids == alice_pub_ids
        assert returned_ids.isdisjoint(bob_pub_ids)

    def test_works_member_filter_respects_visibility_levels(self, api_client, member_setup):
        alice = member_setup["alice"]
        pub_w = MemberWork.objects.create(
            member=alice,
            category=WorkCategory.PROJECT,
            title="Public Work",
            visibility=VisibilityLevel.PUBLIC,
        )
        int_w = MemberWork.objects.create(
            member=alice,
            category=WorkCategory.INTERNSHIP,
            title="Internal Work",
            visibility=VisibilityLevel.INTERNAL,
        )
        priv_w = MemberWork.objects.create(
            member=alice,
            category=WorkCategory.SUPERVISION,
            title="Private Work",
            visibility=VisibilityLevel.PRIVATE,
        )
        url = reverse("work-list")

        api_client.logout()
        ids_vis = {w["id"] for w in api_client.get(url, {"member": str(alice.id)}).data["results"]}
        assert ids_vis == {pub_w.id}

        api_client.force_login(member_setup["bob"])
        ids_mem = {w["id"] for w in api_client.get(url, {"member": str(alice.id)}).data["results"]}
        assert ids_mem == {pub_w.id, int_w.id}

        api_client.force_login(alice)
        ids_owner = {w["id"] for w in api_client.get(url, {"member": str(alice.id)}).data["results"]}
        assert ids_owner == {pub_w.id, int_w.id, priv_w.id}
