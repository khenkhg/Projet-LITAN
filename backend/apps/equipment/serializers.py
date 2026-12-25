from urllib.parse import urlparse
from django.utils.text import slugify
from django.utils.translation import gettext_lazy as _
from rest_framework import serializers
from apps.accounts.validators import validate_image_upload
from .models import Equipment, EquipmentPhoto


def generate_unique_equipment_slug(name: str, exclude_pk=None) -> str:
    """Build a unique slug (<= 100 chars) from an equipment name."""
    max_len = Equipment._meta.get_field("slug").max_length
    base = (slugify(name) or "equipement")[:max_len]
    slug = base
    counter = 2
    qs = Equipment.objects.all()
    if exclude_pk is not None:
        qs = qs.exclude(pk=exclude_pk)
    while qs.filter(slug=slug).exists():
        suffix = f"-{counter}"
        slug = f"{base[: max_len - len(suffix)]}{suffix}"
        counter += 1
    return slug


class EquipmentPhotoSerializer(serializers.ModelSerializer):
    """Serialized equipment photo with upload validation (size, extension, content)."""

    class Meta:
        model = EquipmentPhoto
        fields = ["id", "image", "caption", "is_primary", "order"]
        read_only_fields = ["id"]

    def validate_image(self, value):
        return validate_image_upload(value)


class EquipmentSerializer(serializers.ModelSerializer):
    photos = EquipmentPhotoSerializer(many=True, read_only=True)

    class Meta:
        model = Equipment
        fields = [
            "id",
            "name",
            "slug",
            "category",
            "description",
            "specifications",
            "location",
            "booking_url",
            "is_operational",
            "photos",
            "created_at",
        ]
        read_only_fields = ["id", "slug", "photos", "created_at"]

    def validate_booking_url(self, value):
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        parsed = urlparse(cleaned)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            raise serializers.ValidationError(
                _("Seules les URLs commençant par http:// ou https:// sont autorisées.")
            )
        return cleaned

    def validate_specifications(self, value):
        if value is None:
            return {}
        if not isinstance(value, dict):
            raise serializers.ValidationError(
                _("Les caractéristiques doivent être un objet clé-valeur.")
            )
        cleaned = {}
        for k, v in value.items():
            key = str(k).strip()
            if not key:
                continue
            if not isinstance(v, (str, int, float, bool)):
                raise serializers.ValidationError(
                    _("Chaque valeur de caractéristique doit être un texte ou un nombre.")
                )
            cleaned[key] = v
        return cleaned

    def create(self, validated_data):
        validated_data["slug"] = generate_unique_equipment_slug(
            validated_data.get("name", "")
        )
        return super().create(validated_data)
