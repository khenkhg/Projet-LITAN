from django.utils.translation import gettext_lazy as _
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

    def validate(self, attrs):
        start_date = attrs.get(
            "start_date",
            self.instance.start_date if self.instance else None,
        )
        end_date = attrs.get(
            "end_date",
            self.instance.end_date if self.instance else None,
        )
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError(
                {
                    "end_date": _(
                        "La date de fin ne peut pas être antérieure à la date de début."
                    )
                }
            )
        return attrs
