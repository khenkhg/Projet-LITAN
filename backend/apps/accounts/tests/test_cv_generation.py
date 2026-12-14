import pytest
from django.urls import reverse
from rest_framework.test import APIClient
from apps.accounts.models import User, MemberProfile, AccountStatus, VisibilityLevel
from apps.works.models import MemberWork, WorkCategory
from apps.publications.models import Publication, PublicationAuthor


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def member(db):
    user = User.objects.create_user(
        email="cv_prof@estin.dz",
        username="cv_prof@estin.dz",
        first_name="Samir",
        last_name="Brahimi",
        status=AccountStatus.APPROVED,
    )
    profile = user.profile
    profile.bio = "Expert en Vision par Ordinateur"
    profile.bio_visibility = VisibilityLevel.PUBLIC
    profile.research_domains = "Machine Learning, Computer Vision"
    profile.phone = "0550112233"
    profile.phone_visibility = VisibilityLevel.PRIVATE
    profile.save()
    return user


@pytest.fixture
def pending_user(db):
    user = User.objects.create_user(
        email="cv_pending@estin.dz",
        username="cv_pending@estin.dz",
        first_name="Pending",
        last_name="User",
        status=AccountStatus.PENDING,
    )
    return user


@pytest.mark.django_db
class TestCVGeneration:
    def test_visitor_can_download_approved_member_cv_pdf(self, api_client, member):
        url = reverse("profile-download-cv", kwargs={"slug": member.profile.slug})
        response = api_client.get(url)

        assert response.status_code == 200
        assert response["Content-Type"] == "application/pdf"
        assert response.content.startswith(b"%PDF")
        assert len(response.content) > 1000

    def test_visitor_cannot_download_pending_user_cv(self, api_client, pending_user):
        url = reverse("profile-download-cv", kwargs={"slug": pending_user.profile.slug})
        response = api_client.get(url)
        assert response.status_code in (404, 403)

    def test_cv_pdf_generation_with_works_and_publications(self, api_client, member):
        # Add a work
        MemberWork.objects.create(
            member=member,
            category=WorkCategory.PROJECT,
            title="Projet Détection d'Anomalies",
            include_in_cv=True,
            visibility=VisibilityLevel.PUBLIC,
        )

        # Add a publication
        pub = Publication.objects.create(
            title="Deep Learning for Anomaly Detection",
            year=2025,
            venue="IEEE Transactions on Pattern Analysis",
        )
        PublicationAuthor.objects.create(
            publication=pub,
            member=member,
            author_name="S. Brahimi",
            order=1,
        )

        url = reverse("profile-download-cv", kwargs={"slug": member.profile.slug})
        response = api_client.get(url)

        assert response.status_code == 200
        assert response["Content-Type"] == "application/pdf"
        assert response.content.startswith(b"%PDF")
