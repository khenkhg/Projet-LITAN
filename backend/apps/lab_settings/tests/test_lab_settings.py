import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.lab_settings.models import LabSettings


@pytest.mark.django_db
def test_lab_settings_returns_presentation_and_contact():
    settings_obj = LabSettings.get()
    settings_obj.name = "Laboratoire LITAN"
    settings_obj.presentation = "Présentation officielle."
    settings_obj.contact_email = "litan@estin.dz"
    settings_obj.contact_phone = "+213 34 00 00 00"
    settings_obj.address = "ESTIN, Béjaïa"
    settings_obj.map_embed_url = "https://example.org/map"
    settings_obj.save()

    res = APIClient().get(reverse("lab-settings"))
    assert res.status_code == 200
    assert res.data["name"] == "Laboratoire LITAN"
    assert res.data["presentation"] == "Présentation officielle."
    assert res.data["contact_email"] == "litan@estin.dz"
    assert res.data["contact_phone"] == "+213 34 00 00 00"
    assert res.data["address"] == "ESTIN, Béjaïa"
    assert res.data["map_embed_url"] == "https://example.org/map"
