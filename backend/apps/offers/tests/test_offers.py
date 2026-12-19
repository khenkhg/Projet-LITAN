from datetime import timedelta
import pytest
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User, AccountStatus
from apps.teams.models import Team
from apps.offers.models import Offer, OfferType, OfferStatus


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def team_a():
    return Team.objects.create(name="IA", slug="ia", acronym="IA")


@pytest.fixture
def team_b():
    return Team.objects.create(name="Secu", slug="secu", acronym="SECU")


@pytest.fixture
def leader_a(team_a):
    u = User.objects.create(
        email="lead@estin.dz", username="lead@estin.dz", status=AccountStatus.APPROVED
    )
    team_a.leader = u
    team_a.save()
    return u


@pytest.fixture
def member():
    return User.objects.create(
        email="sup@estin.dz", username="sup@estin.dz", status=AccountStatus.APPROVED
    )


@pytest.fixture
def other_member():
    return User.objects.create(
        email="other@estin.dz", username="other@estin.dz", status=AccountStatus.APPROVED
    )


@pytest.mark.django_db
class TestOffersAPI:
    def test_validation_workflow_and_auto_expiration(
        self, api_client, team_a, team_b, leader_a, member, other_member
    ):
        today = timezone.localdate()
        future = today + timedelta(days=30)
        past = today - timedelta(days=1)

        expired = Offer.objects.create(
            title="Expired PFE",
            offer_type=OfferType.PFE,
            description="Old",
            supervisor=member,
            team=team_a,
            deadline=past,
            contact_email="sup@estin.dz",
            status=OfferStatus.VALIDATED,
        )

        # Member creates offer — cannot directly set status=VALIDATED
        api_client.force_login(member)
        assert api_client.post(
            reverse("offer-list"),
            {
                "title": "Direct Publish Attempt",
                "offer_type": "stage",
                "description": "Test",
                "team_id": team_a.id,
                "deadline": str(future),
                "contact_email": "sup@estin.dz",
                "status": "validated",
            },
            format="json",
        ).status_code == 400

        create_res = api_client.post(
            reverse("offer-list"),
            {
                "title": "New PFE Offer",
                "offer_type": "pfe",
                "description": "ML project",
                "team_id": team_a.id,
                "duration": "6 mois",
                "deadline": str(future),
                "contact_email": "sup@estin.dz",
                "status": "pending_review",
            },
            format="json",
        )
        assert create_res.status_code == 201
        offer_id = create_res.data["id"]

        # Visitor sees neither expired nor pending_review offers
        api_client.logout()
        assert api_client.get(reverse("offer-list")).data["results"] == []

        # Regular member cannot validate
        api_client.force_login(other_member)
        assert api_client.post(reverse("offer-validate-offer", args=[offer_id])).status_code == 404

        # Team leader validates offer
        api_client.force_login(leader_a)
        val_res = api_client.post(reverse("offer-validate-offer", args=[offer_id]))
        assert val_res.status_code == 200
        assert val_res.data["status"] == OfferStatus.VALIDATED
        assert val_res.data["validated_by"] == leader_a.id
        assert val_res.data["validated_at"] is not None

        # Now visitor sees ONLY the validated non-expired offer (expired stays hidden)
        api_client.logout()
        results = api_client.get(reverse("offer-list")).data["results"]
        assert [o["id"] for o in results] == [offer_id]
        assert expired.id not in [o["id"] for o in results]
