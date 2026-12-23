from rest_framework import serializers
from apps.accounts.models import AccountStatus
from .models import Team, TeamMembership, TeamSlugRedirect


class TeamLeaderSerializer(serializers.Serializer):
    """Safe public representation of a team leader (never exposes email)."""

    id = serializers.IntegerField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()
    full_name = serializers.SerializerMethodField()
    slug = serializers.SerializerMethodField()

    def get_full_name(self, obj):
        return obj.get_full_name() or ""

    def get_slug(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.slug if profile else None


class TeamSerializer(serializers.ModelSerializer):
    leader = serializers.SerializerMethodField()

    class Meta:
        model = Team
        fields = [
            "id", "name", "slug", "acronym", "description",
            "research_axes", "leader", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "leader", "created_at", "updated_at"]

    def get_leader(self, obj):
        leader = obj.leader
        if not leader or leader.status != AccountStatus.APPROVED:
            return None
        return TeamLeaderSerializer(leader).data


class TeamMembershipSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeamMembership
        fields = [
            "id", "team", "user", "role_in_team", "joined_at", "is_active",
        ]
        read_only_fields = ["id", "team", "user", "joined_at"]


class TeamSlugRedirectSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeamSlugRedirect
        fields = [
            "id", "old_slug", "team", "created_at",
        ]
        read_only_fields = ["id", "old_slug", "team", "created_at"]
