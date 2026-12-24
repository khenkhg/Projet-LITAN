import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.teams.models import Team, TeamSlugRedirect


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestTeamSlugRedirectAPI:
    def test_old_slug_redirects_via_model_publicly(self, api_client):
        team = Team.objects.create(name="Systèmes Intelligents", slug="si-new")
        TeamSlugRedirect.objects.create(old_slug="si-old", team=team)

        url = reverse("team-slug-redirect", args=["si-old"])
        res = api_client.get(url)
        assert res.status_code == 200
        assert res.data["slug"] == "si-new"
        assert res.data["name"] == "Systèmes Intelligents"
        assert res.data["redirected"] is True

    def test_current_slug_resolves_without_redirect(self, api_client):
        Team.objects.create(name="Réseaux", slug="reseaux")
        res = api_client.get(reverse("team-slug-redirect", args=["reseaux"]))
        assert res.status_code == 200
        assert res.data["slug"] == "reseaux"
        assert res.data["redirected"] is False

    def test_unknown_slug_returns_404(self, api_client):
        res = api_client.get(reverse("team-slug-redirect", args=["does-not-exist"]))
        assert res.status_code == 404

    def test_team_leader_serialized_safely_without_email(self, api_client):
        from apps.accounts.models import AccountStatus, User

        leader = User.objects.create(
            email="leader@estin.dz",
            username="leader@estin.dz",
            first_name="Nadia",
            last_name="Amrani",
            status=AccountStatus.APPROVED,
        )
        team = Team.objects.create(name="Cloud", slug="cloud", leader=leader)
        res = api_client.get(reverse("team-detail", args=[team.id]))
        assert res.status_code == 200
        assert res.data["leader"]["full_name"] == "Nadia Amrani"
        assert "email" not in res.data["leader"]
        assert "slug" in res.data["leader"]

    def test_unapproved_leader_hidden_on_team(self, api_client):
        from apps.accounts.models import AccountStatus, User

        pending_leader = User.objects.create(
            email="pleader@estin.dz",
            username="pleader@estin.dz",
            status=AccountStatus.PENDING,
        )
        team = Team.objects.create(name="Bio", slug="bio", leader=pending_leader)
        res = api_client.get(reverse("team-detail", args=[team.id]))
        assert res.status_code == 200
        assert res.data["leader"] is None


@pytest.mark.django_db
class TestTeamPermissionsAndDetails:
    @pytest.fixture
    def setup_data(self, db):
        from apps.accounts.models import AccountStatus, MemberProfile, User, VisibilityLevel
        from apps.teams.models import TeamMembership

        leader1 = User.objects.create(
            email="leader1@estin.dz",
            username="leader1@estin.dz",
            first_name="Lina",
            last_name="Benali",
            status=AccountStatus.APPROVED,
        )
        leader2 = User.objects.create(
            email="leader2@estin.dz",
            username="leader2@estin.dz",
            first_name="Karim",
            last_name="Saadi",
            status=AccountStatus.APPROVED,
        )
        member = User.objects.create(
            email="member@estin.dz",
            username="member@estin.dz",
            first_name="Sami",
            last_name="Haddad",
            status=AccountStatus.APPROVED,
        )
        pending = User.objects.create(
            email="pending@estin.dz",
            username="pending@estin.dz",
            first_name="Pend",
            last_name="Ing",
            status=AccountStatus.PENDING,
        )
        rejected = User.objects.create(
            email="rejected@estin.dz",
            username="rejected@estin.dz",
            first_name="Rej",
            last_name="Ected",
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

        # Profiles with distinct visibility levels
        MemberProfile.objects.update_or_create(
            user=leader1,
            defaults={
                "slug": "lina-benali",
                "research_domains": "Machine Learning",
                "research_domains_visibility": VisibilityLevel.PUBLIC,
            },
        )
        MemberProfile.objects.update_or_create(
            user=member,
            defaults={
                "slug": "sami-haddad",
                "research_domains": "Internal Secret Topic",
                "research_domains_visibility": VisibilityLevel.INTERNAL,
            },
        )

        team1 = Team.objects.create(
            name="Intelligence Artificielle",
            slug="ia",
            acronym="IA",
            description="Initial desc",
            research_axes=["NLP"],
            leader=leader1,
        )
        team2 = Team.objects.create(
            name="Sécurité",
            slug="securite",
            acronym="SEC",
            description="Sec desc",
            research_axes=["Crypto"],
            leader=leader2,
        )

        TeamMembership.objects.create(team=team1, user=leader1, role_in_team="Responsable", is_active=True)
        TeamMembership.objects.create(team=team1, user=member, role_in_team="Chercheur", is_active=True)
        TeamMembership.objects.create(team=team1, user=leader2, role_in_team="Ancien", is_active=False)
        TeamMembership.objects.create(team=team1, user=pending, role_in_team="En attente", is_active=True)
        TeamMembership.objects.create(team=team1, user=rejected, role_in_team="Rejeté", is_active=True)

        return {
            "leader1": leader1,
            "leader2": leader2,
            "member": member,
            "pending": pending,
            "rejected": rejected,
            "director": director,
            "team1": team1,
            "team2": team2,
        }

    def test_leader_can_edit_own_team_description_and_axes(self, api_client, setup_data):
        api_client.force_login(setup_data["leader1"])
        url = reverse("team-detail", args=[setup_data["team1"].id])
        res = api_client.patch(
            url,
            {
                "description": "Updated by leader",
                "research_axes": ["  Vision  ", "", "LLMs"],
            },
            format="json",
        )
        assert res.status_code == 200
        assert res.data["description"] == "Updated by leader"
        assert res.data["research_axes"] == ["Vision", "LLMs"]

    def test_leader_cannot_rename_change_acronym_change_leader_create_or_delete(self, api_client, setup_data):
        api_client.force_login(setup_data["leader1"])
        team1 = setup_data["team1"]
        url = reverse("team-detail", args=[team1.id])

        assert api_client.patch(url, {"name": "Renamed"}, format="json").status_code == 403
        assert api_client.patch(url, {"slug": "ia-new"}, format="json").status_code == 403
        assert api_client.patch(url, {"acronym": "NEW"}, format="json").status_code == 403
        assert api_client.patch(url, {"leader": setup_data["member"].id}, format="json").status_code == 403
        assert api_client.post(
            reverse("team-list"),
            {"name": "Rogue", "slug": "rogue", "acronym": "ROG"},
            format="json",
        ).status_code == 403
        assert api_client.delete(url).status_code == 403

    def test_unauthorized_users_cannot_edit_create_or_delete(self, api_client, setup_data):
        team1_url = reverse("team-detail", args=[setup_data["team1"].id])
        list_url = reverse("team-list")

        # Visitor
        api_client.logout()
        assert api_client.patch(team1_url, {"description": "Hack"}, format="json").status_code in (401, 403)
        assert api_client.post(list_url, {"name": "X", "slug": "x", "acronym": "X"}, format="json").status_code in (401, 403)
        assert api_client.delete(team1_url).status_code in (401, 403)

        # Pending, rejected, ordinary member, and leader of another team all get 403
        for role in ("pending", "rejected", "member", "leader2"):
            api_client.force_login(setup_data[role])
            assert api_client.patch(team1_url, {"description": f"Hack {role}"}, format="json").status_code == 403
            assert api_client.post(list_url, {"name": f"T-{role}", "slug": f"t-{role}", "acronym": role[:3].upper()}, format="json").status_code == 403
            assert api_client.delete(team1_url).status_code == 403

    def test_director_can_create_rename_with_slug_redirect_and_delete(self, api_client, setup_data):
        api_client.force_login(setup_data["director"])
        list_url = reverse("team-list")

        # Create
        res_create = api_client.post(
            list_url,
            {"name": "Data Science", "slug": "data-science", "acronym": "DS", "leader": setup_data["member"].id},
            format="json",
        )
        assert res_create.status_code == 201
        tid = res_create.data["id"]

        # Rename slug -> creates TeamSlugRedirect
        detail_url = reverse("team-detail", args=[tid])
        res_rename = api_client.patch(
            detail_url,
            {"name": "Science des Données", "slug": "science-donnees"},
            format="json",
        )
        assert res_rename.status_code == 200
        assert TeamSlugRedirect.objects.filter(old_slug="data-science", team_id=tid).exists()

        res_redirect = api_client.get(reverse("team-slug-redirect", args=["data-science"]))
        assert res_redirect.status_code == 200
        assert res_redirect.data["id"] == tid
        assert res_redirect.data["slug"] == "science-donnees"
        assert res_redirect.data["redirected"] is True

        # Delete
        res_del = api_client.delete(detail_url)
        assert res_del.status_code == 204

    def test_duplicate_empty_acronym_returns_400_not_500(self, api_client, setup_data):
        api_client.force_login(setup_data["director"])
        list_url = reverse("team-list")
        res1 = api_client.post(
            list_url,
            {"name": "Empty One", "slug": "empty-one", "acronym": ""},
            format="json",
        )
        assert res1.status_code == 201

        res2 = api_client.post(
            list_url,
            {"name": "Empty Two", "slug": "empty-two", "acronym": ""},
            format="json",
        )
        assert res2.status_code == 400
        assert "acronym" in res2.data

    def test_delete_team_with_offer_returns_400(self, api_client, setup_data):
        from datetime import date, timedelta
        from apps.offers.models import Offer, OfferType

        Offer.objects.create(
            title="Stage IA",
            offer_type=OfferType.STAGE,
            description="Desc",
            team=setup_data["team1"],
            deadline=date.today() + timedelta(days=30),
            contact_email="contact@estin.dz",
        )
        api_client.force_login(setup_data["director"])
        res = api_client.delete(reverse("team-detail", args=[setup_data["team1"].id]))
        assert res.status_code == 400
        assert Team.objects.filter(pk=setup_data["team1"].id).exists()

    def test_team_members_only_active_approved_no_email_and_visibility(self, api_client, setup_data):
        url = reverse("team-detail", args=[setup_data["team1"].id])

        # Visitor sees only active approved members, no email, no internal research_domains
        api_client.logout()
        res_vis = api_client.get(url)
        assert res_vis.status_code == 200
        ids = {m["id"] for m in res_vis.data["members"]}
        assert ids == {setup_data["leader1"].id, setup_data["member"].id}
        for m in res_vis.data["members"]:
            assert "email" not in m
            assert "contact_email" not in m
        leader_entry = next(m for m in res_vis.data["members"] if m["id"] == setup_data["leader1"].id)
        member_entry = next(m for m in res_vis.data["members"] if m["id"] == setup_data["member"].id)
        assert leader_entry["research_domains"] == "Machine Learning"
        assert "research_domains" not in member_entry

        # Approved member DOES see internal research_domains
        api_client.force_login(setup_data["leader2"])
        res_mem = api_client.get(url)
        member_entry_auth = next(m for m in res_mem.data["members"] if m["id"] == setup_data["member"].id)
        assert member_entry_auth["research_domains"] == "Internal Secret Topic"

    def test_director_and_site_admin_manage_memberships_and_reactivate_inactive(self, api_client, setup_data):
        from apps.accounts.models import AccountStatus, User
        from apps.teams.models import TeamMembership

        site_admin = User.objects.create(
            email="siteadmin@estin.dz",
            username="siteadmin@estin.dz",
            first_name="Admin",
            last_name="Site",
            status=AccountStatus.APPROVED,
            is_site_admin=True,
        )
        new_member = User.objects.create(
            email="newmem@estin.dz",
            username="newmem@estin.dz",
            first_name="Amine",
            last_name="Zed",
            status=AccountStatus.APPROVED,
        )
        team1 = setup_data["team1"]
        members_url = f"/api/teams/{team1.id}/members/"

        # Director adds approved member
        api_client.force_login(setup_data["director"])
        res_add = api_client.post(
            members_url,
            {"user": new_member.id, "role_in_team": "  Doctorant  "},
            format="json",
        )
        assert res_add.status_code == 201
        assert res_add.data["id"] == new_member.id
        assert res_add.data["role_in_team"] == "Doctorant"
        assert "email" not in res_add.data

        # Adding already active member returns 400 (not 500)
        res_dup = api_client.post(
            members_url,
            {"user": new_member.id, "role_in_team": "Chercheur"},
            format="json",
        )
        assert res_dup.status_code == 400

        # Adding pending, rejected, or unknown user returns 400
        for bad_user_id in (setup_data["pending"].id, setup_data["rejected"].id, 999999):
            res_bad = api_client.post(
                members_url,
                {"user": bad_user_id, "role_in_team": "Test"},
                format="json",
            )
            assert res_bad.status_code == 400

        # Site admin updates role and removes member (user account survives)
        api_client.force_login(site_admin)
        detail_url = f"/api/teams/{team1.id}/members/{new_member.id}/"
        res_role = api_client.patch(detail_url, {"role_in_team": "Chercheur senior"}, format="json")
        assert res_role.status_code == 200
        assert res_role.data["role_in_team"] == "Chercheur senior"
        assert "email" not in res_role.data

        res_del = api_client.delete(detail_url)
        assert res_del.status_code == 204
        assert not TeamMembership.objects.filter(team=team1, user=new_member).exists()
        assert User.objects.filter(pk=new_member.id).exists()

        # Reactivating previously inactive membership (leader2 in setup_data)
        res_react = api_client.post(
            members_url,
            {"user": setup_data["leader2"].id, "role_in_team": "Associé"},
            format="json",
        )
        assert res_react.status_code == 200
        assert res_react.data["role_in_team"] == "Associé"
        m = TeamMembership.objects.get(team=team1, user=setup_data["leader2"])
        assert m.is_active is True

    def test_cannot_remove_current_leader_until_another_leader_is_assigned(self, api_client, setup_data):
        from apps.teams.models import TeamMembership

        team1 = setup_data["team1"]
        leader1 = setup_data["leader1"]
        member = setup_data["member"]
        leader_member_url = f"/api/teams/{team1.id}/members/{leader1.id}/"

        api_client.force_login(setup_data["director"])
        res_blocked = api_client.delete(leader_member_url)
        assert res_blocked.status_code == 400
        assert "detail" in res_blocked.data
        assert TeamMembership.objects.filter(team=team1, user=leader1, is_active=True).exists()

        # Assign another leader, then removal succeeds
        res_swap = api_client.patch(
            reverse("team-detail", args=[team1.id]),
            {"leader": member.id},
            format="json",
        )
        assert res_swap.status_code == 200

        res_ok = api_client.delete(leader_member_url)
        assert res_ok.status_code == 204
        assert not TeamMembership.objects.filter(team=team1, user=leader1).exists()

    def test_unauthorized_users_cannot_manage_memberships(self, api_client, setup_data):
        from apps.accounts.models import AccountStatus, User

        pending_director = User.objects.create(
            email="pdir@estin.dz",
            username="pdir@estin.dz",
            status=AccountStatus.PENDING,
            is_director=True,
        )
        rejected_director = User.objects.create(
            email="rdir@estin.dz",
            username="rdir@estin.dz",
            status=AccountStatus.REJECTED,
            is_director=True,
        )
        extra_user = User.objects.create(
            email="extra@estin.dz",
            username="extra@estin.dz",
            status=AccountStatus.APPROVED,
        )

        team1 = setup_data["team1"]
        members_url = f"/api/teams/{team1.id}/members/"
        member_detail_url = f"/api/teams/{team1.id}/members/{setup_data['member'].id}/"

        # Visitor
        api_client.logout()
        assert api_client.post(members_url, {"user": extra_user.id}, format="json").status_code in (401, 403)
        assert api_client.patch(member_detail_url, {"role_in_team": "Hack"}, format="json").status_code in (401, 403)
        assert api_client.delete(member_detail_url).status_code in (401, 403)

        # Pending, rejected, ordinary member, OWN team leader, OTHER team leader, unapproved directors
        for user in (
            setup_data["pending"],
            setup_data["rejected"],
            setup_data["member"],
            setup_data["leader1"],
            setup_data["leader2"],
            pending_director,
            rejected_director,
        ):
            api_client.force_login(user)
            assert api_client.post(members_url, {"user": extra_user.id}, format="json").status_code == 403
            assert api_client.patch(member_detail_url, {"role_in_team": "Hack"}, format="json").status_code == 403
            assert api_client.delete(member_detail_url).status_code == 403
