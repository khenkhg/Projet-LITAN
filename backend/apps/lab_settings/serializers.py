from urllib.parse import urlparse
from django.utils.translation import gettext_lazy as _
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
        ]

    def validate_name(self, value):
        cleaned = (value or "").strip()
        if not cleaned:
            raise serializers.ValidationError(
                _("Le nom du laboratoire ne peut pas être vide.")
            )
        return cleaned

    def validate_map_embed_url(self, value):
        cleaned = (value or "").strip()
        if not cleaned:
            return ""
        parsed = urlparse(cleaned)
        if parsed.scheme != "https" or not parsed.netloc or any(ch.isspace() for ch in cleaned):
            raise serializers.ValidationError(
                _("Seule une URL de carte sécurisée commençant par https:// est autorisée.")
            )
        return cleaned
