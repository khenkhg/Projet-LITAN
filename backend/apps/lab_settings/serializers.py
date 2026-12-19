from rest_framework import serializers
from .models import LabSettings


class LabSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = LabSettings
        fields = [
            "name",
            "presentation",
            "contact_email",
            "contact_phone",
            "address",
            "map_embed_url",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]
