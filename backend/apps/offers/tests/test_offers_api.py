from datetime import date, timedelta
import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, User
from apps.offers.models import Offer, OfferStatus, OfferType
from apps.teams.models import Team


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def offer_setup(db):
    leader = User.objects.create(
        email="leader@estin.dz", username="leader@estin.dz", status=AccountStatus.APPROVED
    )
    member = User.objects.create(
        email="member@estin.dz", username="member@estin.dz", status=AccountStatus.APPROVED
    )
    director = User.objects.create(
        email="director@estin.dz",
        username="director@estin.dz",
        status=AccountStatus.APPROVED,
        is_director=True,
    )
    pending = User.objects.create(
        email="pending@estin.dz", username="pending@estin.dz", status=AccountStatus.PENDING
    )
    team = Team.objects.create(name="AI", slug="ai", leader=leader)
    today = date.today()

    valid_open = Offer.objects.create(
        title="Valid Open",
        offer_type=OfferType.STAGE,
        description="d",
        supervisor=member,
        team=team,
        deadline=today + timedelta(days=10),
        contact_email="a@estin.dz",
        status=OfferStatus.VALIDATED,
    )
    valid_expired = Offer.objects.create(
        title="Valid Expired",
        offer_type=OfferType.PFE,
        description="d",
        supervisor=member,
        team=team,
        deadline=today - timedelta(days=1),
        contact_email="a@estin.dz",
        status=OfferStatus.VALIDATED,
    )
    draft = Offer.objects.create(
        title="Draft",
        offer_type=OfferType.THESE,
        description="d",
        supervisor=member,
        team=team,
        deadline=today + timedelta(days=20),
        contact_email="a@estin.dz",
        status=OfferStatus.DRAFT,
    )
    pending_review = Offer.objects.create(
        title="Pending Review",
        offer_type=OfferType.STAGE,
        description="d",
        supervisor=leader,
        team=team,
        deadline=today + timedelta(days=20),
        contact_email="a@estin.dz",
        status=OfferStatus.PENDING_REVIEW,
    )
    rejected = Offer.objects.create(
        title="Rejected",
        offer_type=OfferType.POSTDOC,
        description="d",
        supervisor=leader,
        team=team,
        deadline=today + timedelta(days=20),
        contact_email="a@estin.dz",
        status=OfferStatus.REJECTED,
    )
    return {
        "leader": leader,
        "member": member,
        "director": director,
        "pending": pending,
        "team": team,
        "valid_open": valid_open,
        "valid_expired": valid_expired,
        "draft": draft,
        "pending_review": pending_review,
        "rejected": rejected,
    }


@pytest.mark.django_db
class TestOfferVisibilityFiltering:
    def test_visitor_only_sees_validated_and_unexpired(self, api_client, offer_setup):
        res = api_client.get(reverse("offer-list"))
        assert res.status_code == 200
        ids = {o["id"] for o in res.data["results"]}
        assert ids == {offer_setup["valid_open"].id}

        # Trying to bypass via ?status=draft must still return only validated open offers
        res_bypass = api_client.get(reverse("offer-list") + "?status=draft")
        assert {o["id"] for o in res_bypass.data["results"]} == {offer_setup["valid_open"].id}

        # Detail view hides draft/expired/pending/rejected with 404
        for key in ("valid_expired", "draft", "pending_review", "rejected"):
            assert api_client.get(reverse("offer-detail", args=[offer_setup[key].id])).status_code == 404

    def test_pending_user_only_sees_public_offers(self, api_client, offer_setup):
        api_client.force_login(offer_setup["pending"])
        res = api_client.get(reverse("offer-list"))
        assert {o["id"] for o in res.data["results"]} == {offer_setup["valid_open"].id}

    def test_owner_sees_own_draft_and_expired(self, api_client, offer_setup):
        api_client.force_login(offer_setup["member"])
        res = api_client.get(reverse("offer-list"))
        ids = {o["id"] for o in res.data["results"]}
        assert offer_setup["valid_open"].id in ids
        assert offer_setup["draft"].id in ids
        assert offer_setup["valid_expired"].id in ids
        assert offer_setup["pending_review"].id not in ids
        assert offer_setup["rejected"].id not in ids

    def test_team_leader_and_director_see_team_and_all_offers(self, api_client, offer_setup):
        api_client.force_login(offer_setup["leader"])
        res = api_client.get(reverse("offer-list"))
        assert len(res.data["results"]) == 5

        api_client.force_login(offer_setup["director"])
        res_filtered = api_client.get(reverse("offer-list") + "?status=draft")
        assert {o["id"] for o in res_filtered.data["results"]} == {offer_setup["draft"].id}


@pytest.mark.django_db
class TestOfferWorkflowActions:
    def test_submit_validate_and_reject_workflow(self, api_client, offer_setup):
        draft = offer_setup["draft"]
        submit_url = reverse("offer-submit", args=[draft.id])
        validate_url = reverse("offer-validate", args=[draft.id])
        reject_url = reverse("offer-reject", args=[draft.id])

        # Visitor and pending denied
        assert api_client.post(submit_url).status_code == 403
        api_client.force_login(offer_setup["pending"])
        assert api_client.post(submit_url).status_code == 403

        # Owner can submit draft -> pending_review
        api_client.force_login(offer_setup["member"])
        res = api_client.post(submit_url)
        assert res.status_code == 200
        assert res.data["status"] == OfferStatus.PENDING_REVIEW

        # Owner cannot self-validate or self-reject
        assert api_client.post(validate_url).status_code == 403
        assert api_client.post(reject_url).status_code == 403

        # Team leader of another team cannot validate/reject
        other_leader = User.objects.create(
            email="other-leader@estin.dz",
            username="other-leader@estin.dz",
            status=AccountStatus.APPROVED,
        )
        Team.objects.create(name="Other", slug="other", acronym="OTH", leader=other_leader)
        api_client.force_login(other_leader)
        assert api_client.post(validate_url).status_code == 404

        # Team leader of offer's team CAN validate and audit trail is recorded
        api_client.force_login(offer_setup["leader"])
        res = api_client.post(validate_url)
        assert res.status_code == 200
        assert res.data["status"] == OfferStatus.VALIDATED
        assert res.data["validated_by"] == offer_setup["leader"].id
        assert res.data["validated_at"] is not None

        # Director CAN reject
        api_client.force_login(offer_setup["director"])
        res = api_client.post(reject_url)
        assert res.status_code == 200
        assert res.data["status"] == OfferStatus.REJECTED
        assert res.data["validated_by"] == offer_setup["director"].id
