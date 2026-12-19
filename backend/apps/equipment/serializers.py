from django.utils.text import slugify
from rest_framework import serializers
from config.validators import validate_image_upload
from .models import Equipment, EquipmentPhoto


def generate_unique_equipment_slug(name: str, exclude_pk=None) -> str:
    base = slugify(name)[:90] or "equipement"
    slug = base
    counter = 2
    qs = Equipment.objects.all()
    if exclude_pk:
        qs = qs.exclude(pk=exclude_pk)
    while qs.filter(slug=slug).exists():
        slug = f"{base}-{counter}"
        counter += 1
    return slug


class EquipmentPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = EquipmentPhoto
        fields = ["id", "image", "caption", "is_primary", "order"]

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
        read_only_fields = ["created_at"]
        extra_kwargs = {
            "slug": {"required": False, "allow_blank": True},
        }

    def validate_specifications(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Les caractéristiques doivent être un objet JSON clé-valeur.")
        return value

    def create(self, validated_data):
        slug = (validated_data.get("slug") or "").strip()
        if not slug:
            validated_data["slug"] = generate_unique_equipment_slug(validated_data["name"])
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if "slug" in validated_data and not (validated_data["slug"] or "").strip():
            validated_data["slug"] = generate_unique_equipment_slug(
                validated_data.get("name", instance.name), exclude_pk=instance.pk
            )
        return super().update(instance, validated_data)
