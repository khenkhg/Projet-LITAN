from rest_framework import serializers
from .models import MemberWork


class MemberWorkSerializer(serializers.ModelSerializer):
    class Meta:
        model = MemberWork
        fields = [
            "id", "title", "description", "date", "type",
            "member", "order", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]