"""
Batch 1 security, privacy (Law 18-07), permission, and upload validation tests.
"""

from datetime import date, timedelta
from io import BytesIO
import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import (
    AccountStatus,
    MemberProfile,
    MemberType,
    User,
    VisibilityLevel,
)
from apps.accounts.validators import validate_file_upload, validate_image_upload
from apps.offers.models import Offer, OfferStatus, OfferType
from apps.publications.models import Publication, PublicationType
from apps.teams.models import Team
from apps.works.models import MemberWork, WorkCategory


def make_png_bytes(size=(16, 16), color="blue") -> bytes:
    buf = BytesIO()
    Image.new("RGB", size, color=color).save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def users(db):
    approved = User.objects.create(
        email="alice@estin.dz",
        username="alice@estin.dz",
        first_name="Alice",
        last_name="Chercheuse",
        status=AccountStatus.APPROVED,
        member_type=MemberType.PERMANENT,
    )
    other = User.objects.create(
        email="bob@estin.dz",
        username="bob@estin.dz",
        first_name="Bob",
        last_name="Membre",
        status=AccountStatus.APPROVED,
        member_type=MemberType.ASSOCIATE,
    )
    pending = User.objects.create(
        email="pending@estin.dz",
        username="pending@estin.dz",
        first_name="Pen",
        last_name="Ding",
        status=AccountStatus.PENDING,
    )
    rejected = User.objects.create(
        email="rejected@estin.dz",
        username="rejected@estin.dz",
        first_name="Re",
        last_name="Jected",
        status=AccountStatus.REJECTED,
    )
    director = User.objects.create(
        email="director@estin.dz",
        username="director@estin.dz",
        first_name="Dir",
        last_name="Ecteur",
        status=AccountStatus.APPROVED,
        is_director=True,
    )

    profile = approved.profile
    profile.bio = "Bio publique"
    profile.bio_visibility = VisibilityLevel.PUBLIC
    profile.contact_email = "alice-contact@estin.dz"
    profile.email_visibility = VisibilityLevel.INTERNAL
    profile.phone = "+213555000111"
    profile.phone_visibility = VisibilityLevel.PRIVATE
    profile.office_location = "B204"
    profile.office_location_visibility = VisibilityLevel.INTERNAL
    profile.research_domains = "IA, Robotique"
    profile.research_domains_visibility = VisibilityLevel.PUBLIC
    profile.orcid_id = "0000-0001-2345-6789"
    profile.links_visibility = VisibilityLevel.INTERNAL
    profile.save()

    return {
        "approved": approved,
        "other": other,
        "pending": pending,
        "rejected": rejected,
        "director": director,
    }


@pytest.fixture
def team(users):
    return Team.objects.create(name="IA Lab", slug="ia-lab", leader=users["other"])


@pytest.mark.django_db
class TestPublicUsersPrivacy:
    def test_visitor_only_sees_approved_and_safe_fields(self, api_client, users):
        response = api_client.get(reverse("user-list"))
        assert response.status_code == 200
        results = response.data["results"]
        ids = {u["id"] for u in results}

        assert users["approved"].id in ids
        assert users["other"].id in ids
        assert users["director"].id in ids
        assert users["pending"].id not in ids
        assert users["rejected"].id not in ids

        for item in results:
            for forbidden in ("email", "status", "is_approved", "is_director", "is_site_admin", "password"):
                assert forbidden not in item

    def test_pending_and_rejected_detail_return_404(self, api_client, users):
        assert api_client.get(reverse("user-detail", args=[users["pending"].id])).status_code == 404
        assert api_client.get(reverse("user-detail", args=[users["rejected"].id])).status_code == 404


@pytest.mark.django_db
class TestMemberProfileVisibility:
    def _get_alice_profile(self, client, alice_id):
        res = client.get(reverse("profile-detail", args=[alice_id]))
        assert res.status_code == 200
        return res.data

    def test_visitor_only_sees_public_fields(self, api_client, users):
        data = self._get_alice_profile(api_client, users["approved"].id)
        assert data["bio"] == "Bio publique"
        assert data["research_domains"] == "IA, Robotique"
        # Internal and private must be absent
        for hidden in (
            "contact_email",
            "office_location",
            "phone",
            "orcid_id",
            "google_scholar_url",
            "phone_visibility",
            "email_visibility",
            "bio_visibility",
        ):
            assert hidden not in data
        # Nested user must stay public
        for forbidden in ("email", "status", "is_approved", "is_director", "is_site_admin"):
            assert forbidden not in data["user"]

    def test_pending_and_rejected_treated_as_visitor(self, api_client, users):
        for role in ("pending", "rejected"):
            api_client.force_login(users[role])
            data = self._get_alice_profile(api_client, users["approved"].id)
            assert "bio" in data
            assert "contact_email" not in data
            assert "phone" not in data
            assert "office_location" not in data
            assert "orcid_id" not in data

    def test_other_approved_member_sees_internal_but_not_private(self, api_client, users):
        api_client.force_login(users["other"])
        data = self._get_alice_profile(api_client, users["approved"].id)
        assert data["bio"] == "Bio publique"
        assert data["contact_email"] == "alice-contact@estin.dz"
        assert data["office_location"] == "B204"
        assert data["orcid_id"] == "0000-0001-2345-6789"
        # Private field and visibility flags must remain hidden
        assert "phone" not in data
        assert "phone_visibility" not in data

    def test_owner_and_director_see_all_fields(self, api_client, users):
        for role in ("approved", "director"):
            api_client.force_login(users[role])
            data = self._get_alice_profile(api_client, users["approved"].id)
            assert data["phone"] == "+213555000111"
            assert data["contact_email"] == "alice-contact@estin.dz"
            assert data["phone_visibility"] == VisibilityLevel.PRIVATE

    def test_pending_and_rejected_profiles_hidden_from_public(self, api_client, users):
        res = api_client.get(reverse("profile-list"))
        assert res.status_code == 200
        ids = {p["user"]["id"] for p in res.data["results"]}
        assert users["pending"].id not in ids
        assert users["rejected"].id not in ids
        assert api_client.get(reverse("profile-detail", args=[users["pending"].id])).status_code == 404

    def test_profile_update_permissions(self, api_client, users):
        url = reverse("profile-detail", args=[users["approved"].id])

        # Visitor denied
        assert api_client.patch(url, {"bio": "hack"}, format="json").status_code == 403

        # Pending / rejected denied even on own profile
        for role in ("pending", "rejected"):
            api_client.force_login(users[role])
            own_url = reverse("profile-detail", args=[users[role].id])
            assert api_client.patch(own_url, {"bio": "hack"}, format="json").status_code == 403

        # Other approved member denied
        api_client.force_login(users["other"])
        assert api_client.patch(url, {"bio": "hack"}, format="json").status_code == 403

        # Owner allowed
        api_client.force_login(users["approved"])
        assert api_client.patch(url, {"bio": "Bio mise à jour"}, format="json").status_code == 200
        users["approved"].profile.refresh_from_db()
        assert users["approved"].profile.bio == "Bio mise à jour"

        # Director allowed
        api_client.force_login(users["director"])
        assert api_client.patch(url, {"bio": "Modifié par dir"}, format="json").status_code == 200

        # Non-director cannot delete profile
        api_client.force_login(users["approved"])
        assert api_client.delete(url).status_code == 403

    def test_owner_can_change_visibility_and_it_applies_immediately(self, api_client, users):
        url = reverse("profile-detail", args=[users["approved"].id])
        api_client.force_login(users["approved"])
        res = api_client.patch(url, {"bio_visibility": VisibilityLevel.PRIVATE}, format="json")
        assert res.status_code == 200
        assert res.data["bio_visibility"] == VisibilityLevel.PRIVATE

        # Visitor and other approved member no longer see bio
        api_client.logout()
        assert "bio" not in api_client.get(url).data
        api_client.force_login(users["other"])
        assert "bio" not in api_client.get(url).data


@pytest.mark.django_db
class TestAccountApprovalPermissions:
    def test_only_director_can_list_pending_accounts(self, api_client, users):
        url = reverse("auth-pending")
        assert api_client.get(url).status_code == 403
        for role in ("pending", "rejected", "approved", "other"):
            api_client.force_login(users[role])
            assert api_client.get(url).status_code == 403

        api_client.force_login(users["director"])
        res = api_client.get(url)
        assert res.status_code == 200
        ids = {u["id"] for u in res.data}
        assert users["pending"].id in ids
        assert users["approved"].id not in ids
        assert users["rejected"].id not in ids

    def test_only_director_can_approve_and_audit_trail_saved(self, api_client, users):
        url = reverse("auth-approve", args=[users["pending"].id])
        assert api_client.post(url).status_code == 403
        for role in ("pending", "rejected", "approved"):
            api_client.force_login(users[role])
            assert api_client.post(url).status_code == 403

        api_client.force_login(users["director"])
        res = api_client.post(url)
        assert res.status_code == 200
        users["pending"].refresh_from_db()
        assert users["pending"].status == AccountStatus.APPROVED
        assert users["pending"].approved_by == users["director"]
        assert users["pending"].approved_at is not None

    def test_only_director_can_reject_and_cannot_reject_self(self, api_client, users):
        url = reverse("auth-reject", args=[users["pending"].id])
        api_client.force_login(users["approved"])
        assert api_client.post(url).status_code == 403

        api_client.force_login(users["director"])
        assert api_client.post(reverse("auth-reject", args=[users["director"].id])).status_code == 400
        res = api_client.post(url)
        assert res.status_code == 200
        users["pending"].refresh_from_db()
        assert users["pending"].status == AccountStatus.REJECTED
        assert users["pending"].approved_by == users["director"]
        assert users["pending"].approved_at is not None


@pytest.mark.django_db
class TestObjectLevelPermissions:
    def test_offer_permissions_and_self_validation_blocked(self, api_client, users, team):
        list_url = reverse("offer-list")
        payload = {
            "title": "Stage IA",
            "offer_type": OfferType.STAGE,
            "description": "Description du stage",
            "team": team.id,
            "deadline": (date.today() + timedelta(days=30)).isoformat(),
            "contact_email": "alice@estin.dz",
            "status": OfferStatus.VALIDATED,
        }

        # Visitor, pending, rejected cannot create
        assert api_client.post(list_url, payload, format="json").status_code == 403
        for role in ("pending", "rejected"):
            api_client.force_login(users[role])
            assert api_client.post(list_url, payload, format="json").status_code == 403

        # Regular approved member can create, but cannot self-validate
        api_client.force_login(users["approved"])
        res = api_client.post(list_url, payload, format="json")
        assert res.status_code == 201
        offer_id = res.data["id"]
        assert res.data["status"] == OfferStatus.PENDING_REVIEW
        assert res.data["supervisor"] == users["approved"].id

        # Another non-leader approved member cannot see, edit, or delete it
        third = User.objects.create(
            email="charlie@estin.dz",
            username="charlie@estin.dz",
            status=AccountStatus.APPROVED,
        )
        detail_url = reverse("offer-detail", args=[offer_id])
        api_client.force_login(third)
        assert api_client.patch(detail_url, {"title": "Hijacked"}, format="json").status_code == 404
        assert api_client.delete(detail_url).status_code == 404

        # Owner can edit, still cannot self-validate
        api_client.force_login(users["approved"])
        res = api_client.patch(
            detail_url,
            {"title": "Stage IA v2", "status": OfferStatus.VALIDATED},
            format="json",
        )
        assert res.status_code == 200
        assert res.data["status"] == OfferStatus.PENDING_REVIEW

        # Director can validate and edit
        api_client.force_login(users["director"])
        res = api_client.patch(detail_url, {"status": OfferStatus.VALIDATED}, format="json")
        assert res.status_code == 200
        assert res.data["status"] == OfferStatus.VALIDATED

        # Even after validation, another non-leader member is still denied (403) on edit/delete
        api_client.force_login(third)
        assert api_client.patch(detail_url, {"title": "Hijacked"}, format="json").status_code == 403
        assert api_client.delete(detail_url).status_code == 403

    def test_member_work_write_permissions(self, api_client, users):
        work = MemberWork.objects.create(
            member=users["approved"],
            category=WorkCategory.PROJECT,
            title="Projet secret",
        )
        list_url = reverse("work-list")
        detail_url = reverse("work-detail", args=[work.id])

        # Visitor, pending, rejected cannot create or delete
        for user in (None, users["pending"], users["rejected"]):
            api_client.logout()
            if user:
                api_client.force_login(user)
            assert api_client.post(list_url, {}, format="json").status_code == 403
            assert api_client.delete(detail_url).status_code == 403

        # Other approved member cannot delete someone else's work
        api_client.force_login(users["other"])
        assert api_client.delete(detail_url).status_code == 403

        # Owner can delete own work
        api_client.force_login(users["approved"])
        assert api_client.delete(detail_url).status_code == 204

    def test_doi_import_requires_approved_member(self, api_client, users):
        url = reverse("publication-doi-import")
        for user in (None, users["pending"], users["rejected"]):
            api_client.logout()
            if user:
                api_client.force_login(user)
            res = api_client.post(url, {"dois": ["10.1/test"]}, format="json")
            assert res.status_code == 403

    def test_publication_does_not_leak_user_secrets(self, api_client, users):
        pub = Publication.objects.create(
            title="Safe Paper",
            publication_type=PublicationType.JOURNAL,
            year=2025,
            created_by=users["director"],
        )
        res = api_client.get(reverse("publication-detail", args=[pub.id]))
        assert res.status_code == 200
        # created_by must be an integer ID, never a nested dict with password/email
        assert res.data["created_by"] == users["director"].id


@pytest.mark.django_db
class TestUploadValidation:
    def test_valid_png_passes(self):
        img = SimpleUploadedFile("avatar.png", make_png_bytes(), content_type="image/png")
        assert validate_image_upload(img) is img

    def test_disallowed_image_extension_rejected(self):
        f = SimpleUploadedFile("evil.svg", b"<svg></svg>", content_type="image/svg+xml")
        with pytest.raises(ValidationError):
            validate_image_upload(f)

    def test_fake_image_content_rejected(self):
        f = SimpleUploadedFile("fake.png", b"not actually an image", content_type="image/png")
        with pytest.raises(ValidationError):
            validate_image_upload(f)

    def test_oversized_image_rejected(self, settings):
        settings.MAX_UPLOAD_IMAGE_MB = 1
        big = SimpleUploadedFile("big.png", b"x" * (1024 * 1024 + 10), content_type="image/png")
        with pytest.raises(ValidationError):
            validate_image_upload(big)

    def test_file_upload_validator(self, settings):
        settings.MAX_UPLOAD_FILE_MB = 1
        ok = SimpleUploadedFile("doc.pdf", b"%PDF-1.4", content_type="application/pdf")
        assert validate_file_upload(ok) is ok

        bad_ext = SimpleUploadedFile("run.sh", b"echo hi", content_type="text/plain")
        with pytest.raises(ValidationError):
            validate_file_upload(bad_ext)

        too_big = SimpleUploadedFile("huge.pdf", b"x" * (1024 * 1024 + 5), content_type="application/pdf")
        with pytest.raises(ValidationError):
            validate_file_upload(too_big)

    def test_profile_photo_upload_validated_via_api(self, api_client, users):
        api_client.force_login(users["approved"])
        url = reverse("profile-detail", args=[users["approved"].id])

        bad = SimpleUploadedFile("bad.png", b"fake", content_type="image/png")
        res = api_client.patch(url, {"photo": bad}, format="multipart")
        assert res.status_code == 400
        assert "photo" in res.data
