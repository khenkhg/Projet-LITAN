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
