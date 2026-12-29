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

    def _make_users(self):
        from apps.accounts.models import AccountStatus, MemberType, User
        from apps.teams.models import Team

        leader = User.objects.create_user(
            username="eq_leader",
            email="eq_leader@estin.dz",
            status=AccountStatus.APPROVED,
            member_type=MemberType.PERMANENT,
        )
        Team.objects.create(name="Équipe Équipements", slug="eq-team", acronym="EQ", leader=leader)
        return {
            "director": User.objects.create_user(
                username="eq_dir",
                email="eq_dir@estin.dz",
                status=AccountStatus.APPROVED,
                is_director=True,
            ),
            "site_admin": User.objects.create_user(
                username="eq_admin",
                email="eq_admin@estin.dz",
                status=AccountStatus.APPROVED,
                is_site_admin=True,
            ),
            "pending_director": User.objects.create_user(
                username="eq_pdir",
                email="eq_pdir@estin.dz",
                status=AccountStatus.PENDING,
                is_director=True,
            ),
            "rejected_director": User.objects.create_user(
                username="eq_rdir",
                email="eq_rdir@estin.dz",
                status=AccountStatus.REJECTED,
                is_director=True,
            ),
            "member": User.objects.create_user(
                username="eq_member",
                email="eq_member@estin.dz",
                status=AccountStatus.APPROVED,
                member_type=MemberType.PERMANENT,
            ),
            "leader": leader,
            "pending": User.objects.create_user(
                username="eq_pending",
                email="eq_pending@estin.dz",
                status=AccountStatus.PENDING,
            ),
            "rejected": User.objects.create_user(
                username="eq_rejected",
                email="eq_rejected@estin.dz",
                status=AccountStatus.REJECTED,
            ),
        }

    def test_director_and_site_admin_crud_and_slug_preservation(self, tmp_path):
        users = self._make_users()
        for role in ("director", "site_admin"):
            client = APIClient()
            client.force_authenticate(user=users[role])

            res_create = client.post(
                "/api/equipment/",
                {
                    "name": f"Robot Mobile {role}",
                    "category": "Robotique",
                    "description": "Robot autonome",
                    "specifications": {"Capteurs": "LiDAR", "Poids": "12 kg"},
                    "location": "Salle R1",
                    "booking_url": "https://booking.estin.dz/robot",
                    "is_operational": True,
                },
                format="json",
            )
            assert res_create.status_code == 201
            eq_id = res_create.data["id"]
            original_slug = res_create.data["slug"]
            assert original_slug

            # Rename keeps existing slug
            res_patch = client.patch(
                f"/api/equipment/{eq_id}/",
                {"name": f"Robot Mobile MAJ {role}", "is_operational": False},
                format="json",
            )
            assert res_patch.status_code == 200
            assert res_patch.data["slug"] == original_slug
            assert res_patch.data["is_operational"] is False

            # Invalid booking_url and invalid specifications rejected with 400
            assert client.patch(
                f"/api/equipment/{eq_id}/",
                {"booking_url": "javascript:alert(1)"},
                format="json",
            ).status_code == 400
            assert client.patch(
                f"/api/equipment/{eq_id}/",
                {"specifications": ["not", "a", "dict"]},
                format="json",
            ).status_code == 400

            assert client.delete(f"/api/equipment/{eq_id}/").status_code == 204

    def test_photo_upload_validation_and_delete_endpoints(self, tmp_path):
        users = self._make_users()
        with override_settings(MEDIA_ROOT=tmp_path, MAX_UPLOAD_IMAGE_MB=1):
            eq = Equipment.objects.create(name="Serveur HPC", slug="serveur-hpc")
            client = APIClient()
            client.force_authenticate(user=users["director"])

            # Valid PNG accepted
            res_ok = client.post(
                f"/api/equipment/{eq.id}/photos/",
                {
                    "image": SimpleUploadedFile("ok.png", _make_png_bytes(), content_type="image/png"),
                    "caption": "Façade",
                    "is_primary": True,
                    "order": 1,
                },
                format="multipart",
            )
            assert res_ok.status_code == 201
            photo_id = res_ok.data["id"]

            # Bad extension rejected
            res_ext = client.post(
                f"/api/equipment/{eq.id}/photos/",
                {"image": SimpleUploadedFile("evil.svg", b"<svg/>", content_type="image/svg+xml")},
                format="multipart",
            )
            assert res_ext.status_code == 400
            assert "image" in res_ext.data

            # Fake image content rejected
            res_fake = client.post(
                f"/api/equipment/{eq.id}/photos/",
                {"image": SimpleUploadedFile("fake.png", b"not-an-image", content_type="image/png")},
                format="multipart",
            )
            assert res_fake.status_code == 400
            assert "image" in res_fake.data

            # Oversized image rejected
            big = SimpleUploadedFile(
                "big.png",
                _make_png_bytes() + b"\x00" * (1024 * 1024 + 10),
                content_type="image/png",
            )
            res_big = client.post(
                f"/api/equipment/{eq.id}/photos/",
                {"image": big},
                format="multipart",
            )
            assert res_big.status_code == 400
            assert "image" in res_big.data

            # Delete photo
            assert client.delete(f"/api/equipment/{eq.id}/photos/{photo_id}/").status_code == 204
            assert not EquipmentPhoto.objects.filter(pk=photo_id).exists()

    def test_unauthorized_users_get_403_on_equipment_and_photo_writes(self, tmp_path):
        users = self._make_users()
        with override_settings(MEDIA_ROOT=tmp_path):
            eq = Equipment.objects.create(name="Oscilloscope", slug="oscilloscope")
            photo = EquipmentPhoto.objects.create(
                equipment=eq,
                image=SimpleUploadedFile("p.png", _make_png_bytes(), content_type="image/png"),
            )
            payload = {"name": "Unauthorized Eq"}
            photo_url = f"/api/equipment/{eq.id}/photos/"

            # Visitor
            anon = APIClient()
            assert anon.post("/api/equipment/", payload, format="json").status_code in (401, 403)
            assert anon.patch(f"/api/equipment/{eq.id}/", {"name": "Hack"}, format="json").status_code in (401, 403)
            assert anon.delete(f"/api/equipment/{eq.id}/").status_code in (401, 403)
            assert anon.post(
                photo_url,
                {"image": SimpleUploadedFile("x.png", _make_png_bytes(), content_type="image/png")},
                format="multipart",
            ).status_code in (401, 403)
            assert anon.delete(f"{photo_url}{photo.id}/").status_code in (401, 403)

            # Pending, rejected, ordinary member, team leader, unapproved directors
            for role in ("pending", "rejected", "member", "leader", "pending_director", "rejected_director"):
                client = APIClient()
                client.force_authenticate(user=users[role])
                assert client.post("/api/equipment/", payload, format="json").status_code == 403
                assert client.patch(f"/api/equipment/{eq.id}/", {"name": "Hack"}, format="json").status_code == 403
                assert client.delete(f"/api/equipment/{eq.id}/").status_code == 403
                assert client.post(
                    photo_url,
                    {"image": SimpleUploadedFile("x.png", _make_png_bytes(), content_type="image/png")},
                    format="multipart",
                ).status_code == 403
                assert client.delete(f"{photo_url}{photo.id}/").status_code == 403

            eq.refresh_from_db()
            assert eq.name == "Oscilloscope"
            assert EquipmentPhoto.objects.filter(pk=photo.id).exists()
