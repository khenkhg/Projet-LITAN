from io import BytesIO
import pytest
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import User, AccountStatus
from apps.equipment.models import Equipment


def make_png_file(name="test.png"):
    buf = BytesIO()
    Image.new("RGB", (10, 10), color="blue").save(buf, format="PNG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/png")


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def admin_user():
    return User.objects.create(
        email="admin@estin.dz", username="admin@estin.dz",
        status=AccountStatus.APPROVED, is_site_admin=True,
    )


@pytest.fixture
def member():
    return User.objects.create(
        email="member@estin.dz", username="member@estin.dz", status=AccountStatus.APPROVED
    )


@pytest.mark.django_db
class TestEquipmentAPI:
    def test_public_read_and_admin_write_with_photo_validation(
        self, api_client, admin_user, member
    ):
        eq = Equipment.objects.create(
            name="Serveur GPU",
            slug="serveur-gpu",
            category="Calcul",
            specifications={"GPU": "RTX 4090"},
            booking_url=None,
            is_operational=True,
        )
        Equipment.objects.create(
            name="Drone cassé", slug="drone-casse", is_operational=False
        )

        # Visitor sees only operational equipment
        res = api_client.get(reverse("equipment-list"))
        assert res.status_code == 200
        assert [e["slug"] for e in res.data["results"]] == [eq.slug]

        # Member cannot create equipment
        api_client.force_login(member)
        assert api_client.post(
            reverse("equipment-list"), {"name": "Blocked"}, format="json"
        ).status_code == 403

        # Admin can create and upload valid PNG photo
        api_client.force_login(admin_user)
        upload_url = reverse("equipment-upload-photo", args=[eq.slug])
        photo_res = api_client.post(
            upload_url,
            {"image": make_png_file("gpu.png"), "caption": "Rack", "is_primary": True},
            format="multipart",
        )
        assert photo_res.status_code == 201
        photo_id = photo_res.data["id"]

        # Reject fake / disallowed SVG file
        bad_file = SimpleUploadedFile("evil.svg", b"<svg></svg>", content_type="image/svg+xml")
        assert api_client.post(upload_url, {"image": bad_file}, format="multipart").status_code == 400

        # Admin can delete photo
        del_url = reverse("equipment-delete-photo", args=[eq.slug, photo_id])
        assert api_client.delete(del_url).status_code == 204
