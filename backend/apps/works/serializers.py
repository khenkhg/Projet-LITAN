from rest_framework import serializers
from .models import MemberWork, WorkCategory, WorkStatus
from apps.accounts.models import VisibilityLevel, AccountStatus, User


class MemberWorkSerializer(serializers.ModelSerializer):
    member_id = serializers.IntegerField(source="member.id", read_only=True)
    member_name = serializers.SerializerMethodField()
    member_slug = serializers.SerializerMethodField()

    class Meta:
        model = MemberWork
        fields = [
            "id",
            "member_id",
            "member_name",
            "member_slug",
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

    def get_member_name(self, obj) -> str:
        return obj.member.get_full_name() or obj.member.email

    def get_member_slug(self, obj) -> str:
        if hasattr(obj.member, "profile") and obj.member.profile:
            return obj.member.profile.slug
        return ""

    def create(self, validated_data):
        request = self.context.get("request")
        user = request.user if request else None

        # If admin/director explicitly specifies member_id in request data
        target_member = None
        if user and user.can_manage_site and "member" in self.initial_data:
            target_id = self.initial_data["member"]
            try:
                target_member = User.objects.get(pk=target_id, status=AccountStatus.APPROVED)
            except User.DoesNotExist:
                raise serializers.ValidationError({"member": "Membre introuvable ou non approuvé."})

        validated_data["member"] = target_member or user
        return super().create(validated_data)
