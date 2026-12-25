import pytest
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, MemberType, User
from apps.teams.models import Team
from apps.useful_links.models import UsefulLink


@pytest.mark.django_db
class TestUsefulLinksAPI:
    @pytest.fixture
    def setup_users(self):
        leader = User.objects.create_user(
            username="leader_link",
            email="leader_link@estin.dz",
            status=AccountStatus.APPROVED,
            member_type=MemberType.PERMANENT,
        )
        Team.objects.create(name="Équipe Liens", slug="equipe-liens", acronym="EL", leader=leader)

        return {
            "director": User.objects.create_user(
                username="director_link",
                email="director_link@estin.dz",
                status=AccountStatus.APPROVED,
                is_director=True,
            ),
            "site_admin": User.objects.create_user(
                username="site_admin_link",
                email="site_admin_link@estin.dz",
                status=AccountStatus.APPROVED,
                is_site_admin=True,
            ),
            "pending_director": User.objects.create_user(
                username="pending_dir_link",
                email="pending_dir_link@estin.dz",
                status=AccountStatus.PENDING,
                is_director=True,
            ),
            "rejected_director": User.objects.create_user(
                username="rejected_dir_link",
                email="rejected_dir_link@estin.dz",
                status=AccountStatus.REJECTED,
                is_director=True,
            ),
            "member": User.objects.create_user(
                username="approved_link",
                email="approved_link@estin.dz",
                status=AccountStatus.APPROVED,
                member_type=MemberType.PERMANENT,
            ),
            "leader": leader,
            "pending": User.objects.create_user(
                username="pending_link",
                email="pending_link@estin.dz",
                status=AccountStatus.PENDING,
            ),
            "rejected": User.objects.create_user(
                username="rejected_link",
                email="rejected_link@estin.dz",
                status=AccountStatus.REJECTED,
            ),
        }

    def test_internal_links_visible_only_to_approved_members(self, setup_users):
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

        # Visitor, pending, and rejected only see public links and get 404 on internal detail
        for user in (None, setup_users["pending"], setup_users["rejected"]):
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
        member_client.force_authenticate(user=setup_users["member"])
        resp = member_client.get("/api/useful-links/")
        assert resp.status_code == 200
        ids = {item["id"] for item in resp.data["results"]}
        assert ids == {public_link.id, internal_link.id}

        detail_internal = member_client.get(f"/api/useful-links/{internal_link.id}/")
        assert detail_internal.status_code == 200
        assert detail_internal.data["is_internal"] is True

    def test_director_and_site_admin_can_crud_public_and_internal_links(self, setup_users):
        for role in ("director", "site_admin"):
            client = APIClient()
            client.force_authenticate(user=setup_users[role])

            # Create internal link
            res_create = client.post(
                "/api/useful-links/",
                {
                    "title": f"Ressource {role}",
                    "url": "https://scholar.google.com/",
                    "category": "Recherche",
                    "description": "Description test",
                    "is_internal": True,
                    "order": 3,
                },
                format="json",
            )
            assert res_create.status_code == 201
            link_id = res_create.data["id"]

            # Update to public
            res_patch = client.patch(
                f"/api/useful-links/{link_id}/",
                {"title": f"Ressource MAJ {role}", "is_internal": False, "url": "http://example.org/"},
                format="json",
            )
            assert res_patch.status_code == 200
            assert res_patch.data["title"] == f"Ressource MAJ {role}"
            assert res_patch.data["is_internal"] is False

            # Delete
            res_del = client.delete(f"/api/useful-links/{link_id}/")
            assert res_del.status_code == 204
            assert not UsefulLink.objects.filter(pk=link_id).exists()

    def test_unauthorized_users_cannot_create_edit_or_delete_links(self, setup_users):
        link = UsefulLink.objects.create(
            title="HAL",
            url="https://hal.science/",
            category="Archives",
            is_internal=False,
        )
        payload = {
            "title": "Rogue Link",
            "url": "https://example.com/",
            "category": "Test",
        }

        # Visitor
        anon = APIClient()
        assert anon.post("/api/useful-links/", payload, format="json").status_code in (401, 403)
        assert anon.patch(f"/api/useful-links/{link.id}/", {"title": "Hack"}, format="json").status_code in (401, 403)
        assert anon.put(f"/api/useful-links/{link.id}/", payload, format="json").status_code in (401, 403)
        assert anon.delete(f"/api/useful-links/{link.id}/").status_code in (401, 403)

        # Pending, rejected, ordinary member, team leader, pending director, rejected director
        for role in ("pending", "rejected", "member", "leader", "pending_director", "rejected_director"):
            client = APIClient()
            client.force_authenticate(user=setup_users[role])
            assert client.post("/api/useful-links/", payload, format="json").status_code == 403
            assert client.patch(f"/api/useful-links/{link.id}/", {"title": "Hack"}, format="json").status_code == 403
            assert client.put(f"/api/useful-links/{link.id}/", payload, format="json").status_code == 403
            assert client.delete(f"/api/useful-links/{link.id}/").status_code == 403

        link.refresh_from_db()
        assert link.title == "HAL"

    def test_non_http_url_rejected_on_create_and_update(self, setup_users):
        client = APIClient()
        client.force_authenticate(user=setup_users["director"])

        for bad_url in ("javascript:alert(1)", "ftp://example.com/file", "data:text/html,hi"):
            res_create = client.post(
                "/api/useful-links/",
                {"title": "Bad", "url": bad_url},
                format="json",
            )
            assert res_create.status_code == 400
            assert "url" in res_create.data

        link = UsefulLink.objects.create(
            title="Valid",
            url="https://example.com/",
            is_internal=False,
        )
        for bad_url in ("javascript:alert(1)", "ftp://example.com/file", "data:text/html,hi"):
            res_patch = client.patch(
                f"/api/useful-links/{link.id}/",
                {"url": bad_url},
                format="json",
            )
            assert res_patch.status_code == 400
            assert "url" in res_patch.data

        link.refresh_from_db()
        assert link.url == "https://example.com/"
