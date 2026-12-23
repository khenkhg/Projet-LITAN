from rest_framework import serializers
from apps.accounts.validators import validate_image_upload
from .models import News


class NewsSerializer(serializers.ModelSerializer):
    class Meta:
        model = News
        fields = [
            "id", "title", "slug", "summary", "content", "image",
            "author", "team", "published_at", "is_published",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_image(self, value):
        return validate_image_upload(value)