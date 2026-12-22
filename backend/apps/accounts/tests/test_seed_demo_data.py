import pytest
from django.core.management import CommandError, call_command
from django.test import override_settings

from apps.accounts.models import AccountStatus, User
from apps.equipment.models import Equipment
from apps.news.models import News
from apps.offers.models import Offer, OfferStatus
from apps.publications.models import Publication
from apps.teams.models import Team
from apps.useful_links.models import UsefulLink


@pytest.mark.django_db
class TestSeedDemoDataCommand:
    def test_refuses_when_debug_false_without_force(self):
        with override_settings(DEBUG=False):
            with pytest.raises(CommandError):
                call_command("seed_demo_data")

    def test_idempotent_seed_creates_demo_data_and_three_accounts(self, tmp_path):
        with override_settings(DEBUG=True, MEDIA_ROOT=tmp_path):
            call_command("seed_demo_data")
            call_command("seed_demo_data")

            assert User.objects.filter(email="membre.demo@estin.dz", status=AccountStatus.APPROVED).exists()
            assert User.objects.filter(email="responsable.demo@estin.dz", status=AccountStatus.APPROVED).exists()
            director = User.objects.get(email="directeur.demo@estin.dz")
            assert director.status == AccountStatus.APPROVED
            assert director.is_director is True
            assert director.is_site_admin is True

            assert Team.objects.count() == 2
            assert Publication.objects.count() == 2
            assert Equipment.objects.count() == 2
            assert News.objects.count() == 2
            assert Offer.objects.count() == 3
            assert Offer.objects.filter(status=OfferStatus.PENDING_REVIEW).count() == 1
            assert UsefulLink.objects.filter(is_internal=False).count() == 2
            assert UsefulLink.objects.filter(is_internal=True).count() == 1
