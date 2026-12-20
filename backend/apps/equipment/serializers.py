from rest_framework import serializers
from .models import Equipment


class EquipmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Equipment
        fields = [
            "id", "name", "slug", "category", "description",
            "specifications", "location", "booking_url", "is_operational",
            "created_at",
        ]
        read_only_fields = ["slug", "created_at"]