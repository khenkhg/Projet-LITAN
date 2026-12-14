import pytest
from django.urls import reverse
from rest_framework.test import APIClient
from apps.accounts.models import User, MemberProfile, AccountStatus, VisibilityLevel, MemberType
from apps.teams.models import Team


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def director(db):
    return User.objects.create_user(
        email="director@estin.dz",
        username="director@estin.dz",
        first_name="Prof",
        last_name="Director",
        status=AccountStatus.APPROVED,
        is_director=True,
    )


@pytest.fixture
def site_admin(db):
    return User.objects.create_user(
        email="admin@estin.dz",
        username="admin@estin.dz",
        first_name="Admin",
        last_name="Site",
        status=AccountStatus.APPROVED,
        is_site_admin=True,
    )


@pytest.fixture
def regular_member(db):
    return User.objects.create_user(
        email="member@estin.dz",
        username="member@estin.dz",
        first_name="Ali",
        last_name="Chercheur",
        status=AccountStatus.APPROVED,
        member_type=MemberType.PERMANENT,
    )


@pytest.fixture
def pending_user(db):
    return User.objects.create_user(
        email="newcomer@estin.dz",
        username="newcomer@estin.dz",
        first_name="Nouveau",
        last_name="Doctorant",
        status=AccountStatus.PENDING,
    )


@pytest.fixture
def rejected_user(db):
    return User.objects.create_user(
        email="rejected@estin.dz",
        username="rejected@estin.dz",
        first_name="Refuse",
        last_name="Exclus",
        status=AccountStatus.REJECTED,
    )


@pytest.mark.django_db
class TestPendingAccountsPermissions:
    def test_visitor_cannot_list_pending_accounts(self, api_client):
        url = reverse("auth-pending")
        response = api_client.get(url)
        assert response.status_code in (401, 403)

    def test_regular_member_cannot_list_pending_accounts(self, api_client, regular_member):
        api_client.force_login(regular_member)
        url = reverse("auth-pending")
        response = api_client.get(url)
        assert response.status_code == 403

    def test_director_can_list_pending_accounts(self, api_client, director, pending_user, regular_member):
        api_client.force_login(director)
        url = reverse("auth-pending")
        response = api_client.get(url)
        assert response.status_code == 200
        emails = [u["email"] for u in response.data]
        assert pending_user.email in emails
        assert regular_member.email not in emails

    def test_site_admin_can_list_pending_accounts(self, api_client, site_admin, pending_user):
        api_client.force_login(site_admin)
        url = reverse("auth-pending")
        response = api_client.get(url)
        assert response.status_code == 200
        emails = [u["email"] for u in response.data]
        assert pending_user.email in emails


@pytest.mark.django_db
class TestAccountApprovalAndRejection:
    def test_director_can_approve_pending_user(self, api_client, director, pending_user):
        api_client.force_login(director)
        url = reverse("auth-approve", kwargs={"pk": pending_user.pk})
        response = api_client.post(url, {"member_type": "permanent"}, format="json")

        assert response.status_code == 200
        pending_user.refresh_from_db()
        assert pending_user.status == AccountStatus.APPROVED
        assert pending_user.approved_by == director
        assert pending_user.approved_at is not None
        assert pending_user.member_type == MemberType.PERMANENT

    def test_approve_with_team_assignment(self, api_client, director, pending_user):
        team = Team.objects.create(name="Réseaux et Systèmes", slug="rs")
        api_client.force_login(director)
        url = reverse("auth-approve", kwargs={"pk": pending_user.pk})
        response = api_client.post(
            url,
            {"member_type": "associate", "team_id": team.id},
            format="json",
        )

        assert response.status_code == 200
        pending_user.refresh_from_db()
        assert pending_user.status == AccountStatus.APPROVED
        assert pending_user.member_type == MemberType.ASSOCIATE
        assert team.memberships.filter(user=pending_user).exists()

    def test_approve_already_approved_user_returns_400(self, api_client, director, regular_member):
        api_client.force_login(director)
        url = reverse("auth-approve", kwargs={"pk": regular_member.pk})
        response = api_client.post(url, {}, format="json")
        assert response.status_code == 400

    def test_director_can_reject_pending_user(self, api_client, director, pending_user):
        api_client.force_login(director)
        url = reverse("auth-reject", kwargs={"pk": pending_user.pk})
        response = api_client.post(url, {}, format="json")

        assert response.status_code == 200
        pending_user.refresh_from_db()
        assert pending_user.status == AccountStatus.REJECTED

    def test_regular_member_cannot_approve_or_reject(self, api_client, regular_member, pending_user):
        api_client.force_login(regular_member)
        approve_url = reverse("auth-approve", kwargs={"pk": pending_user.pk})
        reject_url = reverse("auth-reject", kwargs={"pk": pending_user.pk})

        assert api_client.post(approve_url, {}).status_code == 403
        assert api_client.post(reject_url, {}).status_code == 403


@pytest.mark.django_db
class TestProfilesLaw1807Privacy:
    def test_public_profiles_never_show_pending_or_rejected(
        self, api_client, regular_member, pending_user, rejected_user
    ):
        url = reverse("profile-list")
        response = api_client.get(url)
        assert response.status_code == 200
        items = response.data.get("results", response.data)
        user_ids = [p["user_id"] for p in items]
        assert regular_member.id in user_ids
        assert pending_user.id not in user_ids
        assert rejected_user.id not in user_ids

    def test_visitor_sees_only_public_fields(self, api_client, regular_member):
        profile = regular_member.profile
        profile.bio = "Ma biographie publique"
        profile.bio_visibility = VisibilityLevel.PUBLIC
        profile.contact_email = "ali.contact@estin.dz"
        profile.email_visibility = VisibilityLevel.INTERNAL
        profile.phone = "0555123456"
        profile.phone_visibility = VisibilityLevel.PRIVATE
        profile.office_location = "Bureau C-102"
        profile.office_location_visibility = VisibilityLevel.INTERNAL
        profile.save()

        url = reverse("profile-detail", kwargs={"slug": profile.slug})
        response = api_client.get(url)
        assert response.status_code == 200

        data = response.data
        assert data["bio"] == "Ma biographie publique"
        # Internal & Private fields must NOT leak to visitors
        assert data["email"] is None
        assert data["contact_email"] == ""
        assert data["phone"] == ""
        assert data["office_location"] == ""

    def test_logged_in_member_sees_internal_fields_but_not_private(
        self, api_client, regular_member, director
    ):
        profile = regular_member.profile
        profile.contact_email = "ali.contact@estin.dz"
        profile.email_visibility = VisibilityLevel.INTERNAL
        profile.phone = "0555123456"
        profile.phone_visibility = VisibilityLevel.PRIVATE
        profile.office_location = "Bureau C-102"
        profile.office_location_visibility = VisibilityLevel.INTERNAL
        profile.save()

        # Logged in as another member
        other_member = User.objects.create_user(
            email="other@estin.dz",
            username="other@estin.dz",
            status=AccountStatus.APPROVED,
        )
        api_client.force_login(other_member)

        url = reverse("profile-detail", kwargs={"slug": profile.slug})
        response = api_client.get(url)
        assert response.status_code == 200

        data = response.data
        assert data["contact_email"] == "ali.contact@estin.dz"
        assert data["office_location"] == "Bureau C-102"
        # Private field remains hidden from other members
        assert data["phone"] == ""

    def test_profile_owner_sees_all_fields_and_can_update(self, api_client, regular_member):
        profile = regular_member.profile
        profile.phone = "0555123456"
        profile.phone_visibility = VisibilityLevel.PRIVATE
        profile.save()

        api_client.force_login(regular_member)
        url = reverse("profile-detail", kwargs={"slug": profile.slug})
        response = api_client.get(url)
        assert response.status_code == 200
        assert response.data["phone"] == "0555123456"

        # Owner updates their own profile
        patch_response = api_client.patch(
            url,
            {"bio": "Nouvelle bio mise à jour", "bio_visibility": "public"},
            format="json",
        )
        assert patch_response.status_code == 200
        profile.refresh_from_db()
        assert profile.bio == "Nouvelle bio mise à jour"

    def test_member_cannot_update_another_member_profile(self, api_client, regular_member):
        other_member = User.objects.create_user(
            email="malicious@estin.dz",
            username="malicious@estin.dz",
            status=AccountStatus.APPROVED,
        )
        api_client.force_login(other_member)
        url = reverse("profile-detail", kwargs={"slug": regular_member.profile.slug})
        response = api_client.patch(url, {"bio": "Hacked bio"}, format="json")
        assert response.status_code == 403
