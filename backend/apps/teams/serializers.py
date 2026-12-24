from django.utils.translation import gettext_lazy as _
from rest_framework import serializers
from apps.accounts.models import AccountStatus, User
from apps.accounts.serializers import _can_see, _get_viewer_tier
from .models import Team, TeamMembership, TeamSlugRedirect


def serialize_team_member(membership, request=None):
    """Safe public representation of an active team membership (never exposes email)."""
    user = membership.user
    profile = getattr(user, "profile", None)
    entry = {
        "id": user.id,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": user.get_full_name() or "",
        "member_type": user.member_type,
        "role_in_team": membership.role_in_team,
        "slug": profile.slug if profile else None,
    }
    if profile:
        tier = _get_viewer_tier(request, user.id)
        if _can_see(profile.photo_visibility, tier) and profile.photo:
            photo_url = profile.photo.url
            entry["photo"] = (
                request.build_absolute_uri(photo_url)
                if request is not None
                else photo_url
            )
        if _can_see(profile.research_domains_visibility, tier) and profile.research_domains:
            entry["research_domains"] = profile.research_domains
    return entry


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
    leader = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(status=AccountStatus.APPROVED),
        allow_null=True,
        required=False,
    )
    members = serializers.SerializerMethodField()

    class Meta:
        model = Team
        fields = [
            "id",
            "name",
            "slug",
            "acronym",
            "description",
            "research_axes",
            "leader",
            "members",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "members", "created_at", "updated_at"]

    def validate_research_axes(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError(
                _("Les axes de recherche doivent être une liste de textes.")
            )
        cleaned = []
        for item in value:
            if not isinstance(item, str):
                raise serializers.ValidationError(
                    _("Chaque axe de recherche doit être un texte.")
                )
            text = item.strip()
            if text:
                cleaned.append(text)
        return cleaned

    def validate_acronym(self, value):
        cleaned = (value or "").strip()
        qs = Team.objects.filter(acronym=cleaned)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            if cleaned == "":
                raise serializers.ValidationError(
                    _(
                        "Une autre équipe a déjà un acronyme vide. "
                        "Veuillez renseigner un acronyme unique."
                    )
                )
            raise serializers.ValidationError(
                _("Une équipe avec cet acronyme existe déjà.")
            )
        return cleaned

    def get_members(self, obj):
        request = self.context.get("request")
        memberships = (
            obj.memberships.filter(
                is_active=True,
                user__status=AccountStatus.APPROVED,
            )
            .select_related("user", "user__profile")
            .order_by("user__last_name", "user__first_name")
        )
        return [serialize_team_member(m, request) for m in memberships]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        leader = instance.leader
        if leader and leader.status == AccountStatus.APPROVED:
            data["leader"] = TeamLeaderSerializer(leader).data
        else:
            data["leader"] = None
        return data


class TeamMemberAddSerializer(serializers.Serializer):
    """Input serializer for adding an approved member to a team."""

    user = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(status=AccountStatus.APPROVED)
    )
    role_in_team = serializers.CharField(
        max_length=100, required=False, allow_blank=True, default=""
    )

    def validate_role_in_team(self, value):
        return (value or "").strip()


class TeamMemberRoleSerializer(serializers.Serializer):
    """Input serializer for updating a team member's role."""

    role_in_team = serializers.CharField(
        max_length=100, required=False, allow_blank=True, default=""
    )

    def validate_role_in_team(self, value):
        return (value or "").strip()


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
