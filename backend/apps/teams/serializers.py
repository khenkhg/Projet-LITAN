from rest_framework import serializers
from .models import Team, TeamMembership, TeamSlugRedirect

class TeamSerializer(serializers.ModelSerializer):
    class Meta:
        model = Team
        fields = [
            "id", "name", "slug", "acronym", "description",
            "research_axes", "leader", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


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