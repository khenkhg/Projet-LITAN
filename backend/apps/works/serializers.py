from rest_framework import serializers
from .models import MemberWork


class MemberWorkSerializer(serializers.ModelSerializer):
    """Serializer aligned with the real MemberWork model fields."""

    class Meta:
        model = MemberWork
        fields = [
            "id",
            "member",
            "category",
            "title",
            "description",
            "role",
            "status",
            "start_date",
            "end_date",
            "institution_or_partner",
            "include_in_cv",
            "visibility",
            "order",
        ]
        read_only_fields = ["id"]
        extra_kwargs = {
            "member": {"required": False},
        }
