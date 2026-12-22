import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.cv import build_cv_context
from apps.accounts.models import AccountStatus, User, VisibilityLevel
from apps.publications.models import Publication, PublicationAuthor, PublicationType
from apps.works.models import MemberWork, WorkCategory


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def cv_users(db):
    alice = User.objects.create(
        email="alice-cv@estin.dz",
        username="alice-cv@estin.dz",
        first_name="Alice",
        last_name="Benali",
        status=AccountStatus.APPROVED,
    )
    profile = alice.profile
    profile.bio = "Chercheuse en IA"
    profile.bio_visibility = VisibilityLevel.PUBLIC
    profile.contact_email = "alice-internal@estin.dz"
    profile.email_visibility = VisibilityLevel.INTERNAL
    profile.phone = "+213555999888"
    profile.phone_visibility = VisibilityLevel.PRIVATE
    profile.save()

    other = User.objects.create(
        email="bob-cv@estin.dz",
        username="bob-cv@estin.dz",
        status=AccountStatus.APPROVED,
    )
    pending = User.objects.create(
        email="pend-cv@estin.dz",
        username="pend-cv@estin.dz",
        status=AccountStatus.PENDING,
    )

    pub = Publication.objects.create(
        title="Privacy-Preserving Vision",
        publication_type=PublicationType.JOURNAL,
        year=2025,
    )
    PublicationAuthor.objects.create(publication=pub, member=alice, author_name="Alice Benali", order=1)

    MemberWork.objects.create(
        member=alice,
        category=WorkCategory.PROJECT,
        title="Public Project",
        visibility=VisibilityLevel.PUBLIC,
        include_in_cv=True,
    )
    MemberWork.objects.create(
        member=alice,
        category=WorkCategory.INTERNSHIP,
        title="Internal Internship",
        visibility=VisibilityLevel.INTERNAL,
        include_in_cv=True,
    )
    MemberWork.objects.create(
        member=alice,
        category=WorkCategory.SUPERVISION,
        title="Private Supervision",
        visibility=VisibilityLevel.PRIVATE,
        include_in_cv=True,
    )
    MemberWork.objects.create(
        member=alice,
        category=WorkCategory.PROJECT,
        title="Excluded From CV",
        visibility=VisibilityLevel.PUBLIC,
        include_in_cv=False,
    )
    return {"alice": alice, "other": other, "pending": pending}


@pytest.mark.django_db
class TestMemberCVPDF:
    def test_cv_pdf_endpoint_returns_valid_pdf_and_hides_pending(self, api_client, cv_users):
        url = reverse("profile-cv", args=[cv_users["alice"].id])
        res = api_client.get(url)
        assert res.status_code == 200
        assert res["Content-Type"] == "application/pdf"
        assert res.content.startswith(b"%PDF-")
        assert f"cv-{cv_users['alice'].profile.slug}.pdf" in res["Content-Disposition"]

        pending_url = reverse("profile-cv", args=[cv_users["pending"].id])
        assert api_client.get(pending_url).status_code == 404

    def test_cv_context_enforces_law_18_07_visibility(self, rf, cv_users):
        from django.contrib.auth.models import AnonymousUser

        alice = cv_users["alice"]
        profile = alice.profile

        # Visitor sees only public fields & works (and included publications)
        req_visitor = rf.get("/")
        req_visitor.user = AnonymousUser()
        ctx = build_cv_context(profile, req_visitor)
        assert ctx["bio"] == "Chercheuse en IA"
        assert ctx["contact_email"] == ""
        assert ctx["phone"] == ""
        assert len(ctx["publications"]) == 1
        visitor_works = [w.title for _, items in ctx["works_sections"] for w in items]
        assert visitor_works == ["Public Project"]

        # Pending user treated as visitor
        req_pending = rf.get("/")
        req_pending.user = cv_users["pending"]
        ctx_p = build_cv_context(profile, req_pending)
        assert ctx_p["contact_email"] == ""
        assert ctx_p["phone"] == ""

        # Other approved member sees internal, not private
        req_other = rf.get("/")
        req_other.user = cv_users["other"]
        ctx_m = build_cv_context(profile, req_other)
        assert ctx_m["contact_email"] == "alice-internal@estin.dz"
        assert ctx_m["phone"] == ""
        member_works = [w.title for _, items in ctx_m["works_sections"] for w in items]
        assert "Internal Internship" in member_works
        assert "Private Supervision" not in member_works

        # Owner sees all included items (never excluded include_in_cv=False)
        req_owner = rf.get("/")
        req_owner.user = alice
        ctx_o = build_cv_context(profile, req_owner)
        assert ctx_o["phone"] == "+213555999888"
        owner_works = [w.title for _, items in ctx_o["works_sections"] for w in items]
        assert "Private Supervision" in owner_works
        assert "Excluded From CV" not in owner_works
