from rest_framework import serializers
from apps.accounts.validators import validate_image_upload
from .models import Equipment, EquipmentPhoto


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
            "id", "name", "slug", "category", "description",
            "specifications", "location", "booking_url", "is_operational",
            "photos", "created_at",
        ]
        read_only_fields = ["slug", "photos", "created_at"]