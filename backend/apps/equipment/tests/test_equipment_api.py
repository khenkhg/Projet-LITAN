from io import BytesIO
import pytest
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APIClient

from apps.equipment.admin import EquipmentPhotoAdminForm
from apps.equipment.models import Equipment, EquipmentPhoto
from apps.equipment.serializers import EquipmentPhotoSerializer


def _make_png_bytes() -> bytes:
    buf = BytesIO()
    img = Image.new("RGB", (8, 8), color=(30, 64, 175))
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.mark.django_db
class TestEquipmentAPI:
    def test_list_and_detail_include_ordered_photos(self, tmp_path):
        with override_settings(MEDIA_ROOT=tmp_path):
            eq = Equipment.objects.create(
                name="Station GPU A100",
                slug="station-gpu-a100",
                category="Stations de calcul",
                description="Serveur de calcul intensif.",
                specifications={"GPU": "A100 80GB", "RAM": "256 Go"},
                location="Salle B12",
                is_operational=True,
            )
            EquipmentPhoto.objects.create(
                equipment=eq,
                image=SimpleUploadedFile("second.png", _make_png_bytes(), content_type="image/png"),
                caption="Vue arrière",
                is_primary=False,
                order=2,
            )
            EquipmentPhoto.objects.create(
                equipment=eq,
                image=SimpleUploadedFile("first.png", _make_png_bytes(), content_type="image/png"),
                caption="Vue avant",
                is_primary=True,
                order=1,
            )

            client = APIClient()
            list_resp = client.get("/api/equipment/")
            assert list_resp.status_code == 200
            items = list_resp.data["results"]
            assert len(items) == 1
            assert [p["caption"] for p in items[0]["photos"]] == ["Vue avant", "Vue arrière"]
            assert items[0]["photos"][0]["is_primary"] is True

            detail_resp = client.get(f"/api/equipment/{eq.id}/")
            assert detail_resp.status_code == 200
            assert detail_resp.data["name"] == "Station GPU A100"
            assert len(detail_resp.data["photos"]) == 2
            assert detail_resp.data["specifications"] == {"GPU": "A100 80GB", "RAM": "256 Go"}

    def test_photo_serializer_and_admin_form_validate_uploads(self, tmp_path):
        with override_settings(MEDIA_ROOT=tmp_path, MAX_UPLOAD_IMAGE_MB=1):
            eq = Equipment.objects.create(
                name="Drone Hexa",
                slug="drone-hexa",
                is_operational=True,
            )
            # Valid PNG
            valid_img = SimpleUploadedFile("ok.png", _make_png_bytes(), content_type="image/png")
            s_ok = EquipmentPhotoSerializer(data={"image": valid_img, "caption": "OK", "order": 1})
            assert s_ok.is_valid(), s_ok.errors

            # Invalid extension
            bad_ext = SimpleUploadedFile("script.svg", b"<svg></svg>", content_type="image/svg+xml")
            s_ext = EquipmentPhotoSerializer(data={"image": bad_ext, "caption": "Bad"})
            assert not s_ext.is_valid()
            assert "image" in s_ext.errors

            # Fake content with .png extension
            fake_png = SimpleUploadedFile("fake.png", b"not-an-image", content_type="image/png")
            s_fake = EquipmentPhotoSerializer(data={"image": fake_png, "caption": "Fake"})
            assert not s_fake.is_valid()
            assert "image" in s_fake.errors

            # Oversized image (> 1 MB)
            big_png = SimpleUploadedFile(
                "big.png",
                _make_png_bytes() + b"\x00" * (1024 * 1024 + 10),
                content_type="image/png",
            )
            s_big = EquipmentPhotoSerializer(data={"image": big_png, "caption": "Big"})
            assert not s_big.is_valid()
            assert "image" in s_big.errors

            # Admin form also rejects fake content
            fake_admin_png = SimpleUploadedFile("fake2.png", b"not-an-image", content_type="image/png")
            admin_form = EquipmentPhotoAdminForm(
                data={"equipment": eq.id, "caption": "Fake", "is_primary": False, "order": 0},
                files={"image": fake_admin_png},
            )
            assert not admin_form.is_valid()
            assert "image" in admin_form.errors
