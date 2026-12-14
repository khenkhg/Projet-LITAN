import pytest
from django.urls import reverse
from rest_framework.test import APIClient
from apps.accounts.models import User, AccountStatus, VisibilityLevel
from apps.works.models import MemberWork, WorkCategory, WorkStatus


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def approved_member(db):
    user = User.objects.create_user(
        email="researcher@estin.dz",
        username="researcher@estin.dz",
        first_name="Fatima",
        last_name="Zahra",
        status=AccountStatus.APPROVED,
    )
    return user


@pytest.fixture
def other_member(db):
    user = User.objects.create_user(
        email="colleague@estin.dz",
        username="colleague@estin.dz",
        first_name="Khaled",
        last_name="Hocine",
        status=AccountStatus.APPROVED,
    )
    return user


@pytest.fixture
def pending_user(db):
    return User.objects.create_user(
        email="pending@estin.dz",
        username="pending@estin.dz",
        status=AccountStatus.PENDING,
    )


@pytest.fixture
def director(db):
    return User.objects.create_user(
        email="director@estin.dz",
        username="director@estin.dz",
        status=AccountStatus.APPROVED,
        is_director=True,
    )


@pytest.fixture
def sample_works(db, approved_member, pending_user):
    # Public work
    w_pub = MemberWork.objects.create(
        member=approved_member,
        category=WorkCategory.PROJECT,
        title="Projet IA Santé",
        visibility=VisibilityLevel.PUBLIC,
    )
    # Internal work
    w_int = MemberWork.objects.create(
        member=approved_member,
        category=WorkCategory.SUPERVISION,
        title="Encadrement Master BioInfo",
        visibility=VisibilityLevel.INTERNAL,
    )
    # Private work
    w_priv = MemberWork.objects.create(
        member=approved_member,
        category=WorkCategory.INTERNSHIP,
        title="Stage Confidentiel R&D",
        visibility=VisibilityLevel.PRIVATE,
    )
    # Pending user's work
    w_pending = MemberWork.objects.create(
        member=pending_user,
        category=WorkCategory.PROJECT,
        title="Travail candidat non approuve",
        visibility=VisibilityLevel.PUBLIC,
    )
    return {"public": w_pub, "internal": w_int, "private": w_priv, "pending": w_pending}


@pytest.mark.django_db
class TestWorksVisibilityPermissions:
    def test_visitor_sees_only_public_works_of_approved_members(self, api_client, sample_works):
        url = reverse("work-list")
        response = api_client.get(url)
        assert response.status_code == 200
        items = response.data.get("results", response.data)
        titles = [item["title"] for item in items]

        assert "Projet IA Santé" in titles
        assert "Encadrement Master BioInfo" not in titles
        assert "Stage Confidentiel R&D" not in titles
        # Pending members works must NEVER leak to visitors
        assert "Travail candidat non approuve" not in titles

    def test_approved_member_sees_public_and_internal_works(
        self, api_client, other_member, sample_works
    ):
        api_client.force_login(other_member)
        url = reverse("work-list")
        response = api_client.get(url)
        assert response.status_code == 200
        items = response.data.get("results", response.data)
        titles = [item["title"] for item in items]

        assert "Projet IA Santé" in titles
        assert "Encadrement Master BioInfo" in titles
        assert "Stage Confidentiel R&D" not in titles

    def test_owner_sees_their_own_private_works(
        self, api_client, approved_member, sample_works
    ):
        api_client.force_login(approved_member)
        url = reverse("work-list")
        response = api_client.get(url)
        assert response.status_code == 200
        items = response.data.get("results", response.data)
        titles = [item["title"] for item in items]

        assert "Stage Confidentiel R&D" in titles

    def test_director_sees_all_works(self, api_client, director, sample_works):
        api_client.force_login(director)
        url = reverse("work-list")
        response = api_client.get(url)
        assert response.status_code == 200
        items = response.data.get("results", response.data)
        titles = [item["title"] for item in items]

        assert "Projet IA Santé" in titles
        assert "Encadrement Master BioInfo" in titles
        assert "Stage Confidentiel R&D" in titles


@pytest.mark.django_db
class TestWorksCrudPermissions:
    def test_visitor_cannot_create_work(self, api_client):
        url = reverse("work-list")
        response = api_client.post(
            url,
            {"title": "Test", "category": "project"},
            format="json",
        )
        assert response.status_code in (401, 403)

    def test_pending_user_cannot_create_work(self, api_client, pending_user):
        api_client.force_login(pending_user)
        url = reverse("work-list")
        response = api_client.post(
            url,
            {"title": "Projet non approuve", "category": "project"},
            format="json",
        )
        assert response.status_code == 403

    def test_approved_member_can_create_own_work(self, api_client, approved_member):
        api_client.force_login(approved_member)
        url = reverse("work-list")
        response = api_client.post(
            url,
            {
                "title": "Nouveau Projet Robotique",
                "category": "project",
                "role": "Chercheur principal",
                "status": "ongoing",
                "visibility": "public",
            },
            format="json",
        )
        assert response.status_code == 201
        assert response.data["title"] == "Nouveau Projet Robotique"
        assert response.data["member_id"] == approved_member.id

    def test_member_cannot_update_or_delete_another_members_work(
        self, api_client, other_member, sample_works
    ):
        api_client.force_login(other_member)
        work = sample_works["public"]
        url = reverse("work-detail", kwargs={"pk": work.pk})

        patch_res = api_client.patch(url, {"title": "Piratage"}, format="json")
        assert patch_res.status_code == 403

        delete_res = api_client.delete(url)
        assert delete_res.status_code == 403

    def test_owner_can_update_and_delete_own_work(
        self, api_client, approved_member, sample_works
    ):
        api_client.force_login(approved_member)
        work = sample_works["public"]
        url = reverse("work-detail", kwargs={"pk": work.pk})

        patch_res = api_client.patch(url, {"title": "Titre modifie"}, format="json")
        assert patch_res.status_code == 200
        assert patch_res.data["title"] == "Titre modifie"

        delete_res = api_client.delete(url)
        assert delete_res.status_code == 204
        assert not MemberWork.objects.filter(pk=work.pk).exists()

    def test_director_can_update_or_delete_any_work(
        self, api_client, director, sample_works
    ):
        api_client.force_login(director)
        work = sample_works["public"]
        url = reverse("work-detail", kwargs={"pk": work.pk})

        patch_res = api_client.patch(url, {"title": "Modifie par direction"}, format="json")
        assert patch_res.status_code == 200

        delete_res = api_client.delete(url)
        assert delete_res.status_code == 204
