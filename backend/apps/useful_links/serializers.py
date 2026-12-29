from urllib.parse import urlparse
from django.utils.translation import gettext_lazy as _
from rest_framework import serializers
from .models import UsefulLink


class UsefulLinkSerializer(serializers.ModelSerializer):
    class Meta:
        model = UsefulLink
        fields = [
            "id",
            "title",
            "url",
            "category",
            "description",
            "is_internal",
            "order",
        ]
        read_only_fields = ["id"]

    def validate_url(self, value):
        cleaned = (value or "").strip()
        parsed = urlparse(cleaned)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            raise serializers.ValidationError(
                _("Seules les URLs commençant par http:// ou https:// sont autorisées.")
            )
        return cleaned
