from rest_framework import serializers
from .models import User, MemberProfile, VisibilityLevel, AccountStatus
from .validators import validate_image_upload


class PublicUserSerializer(serializers.ModelSerializer):
    """
    Safe public representation of an approved lab user.
    NEVER exposes email, status, approval metadata, or privilege flags.
    """

    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "first_name",
            "last_name",
            "full_name",
            "member_type",
        ]
        read_only_fields = fields

    def get_full_name(self, obj):
        return obj.get_full_name() or ""


class AdminUserSerializer(serializers.ModelSerializer):
    """
    Full user representation reserved exclusively for Director / Site Admin views.
    """

    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "status",
            "is_approved",
            "member_type",
            "is_director",
            "is_site_admin",
            "approved_by",
            "approved_at",
            "date_joined",
        ]
        read_only_fields = fields

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.email


# Keep backwards-compatible safe default alias
UserSerializer = PublicUserSerializer


def _get_viewer_tier(request, profile_user_id: int) -> str:
    """
    Return the visibility tier of the requesting user relative to a profile:
    - 'owner_or_admin': profile owner (approved), approved director, or approved site admin
    - 'member': any other approved logged-in member
    - 'visitor': anonymous, pending, or rejected user
    """
    if request is None:
        return "visitor"
    user = getattr(request, "user", None)
    if not user or not user.is_authenticated:
        return "visitor"
    if user.status != AccountStatus.APPROVED:
        return "visitor"
    if user.id == profile_user_id or user.is_director or user.is_site_admin:
        return "owner_or_admin"
    return "member"


def _can_see(visibility: str, tier: str) -> bool:
    if tier == "owner_or_admin":
        return True
    if tier == "member":
        return visibility in (VisibilityLevel.PUBLIC, VisibilityLevel.INTERNAL)
    return visibility == VisibilityLevel.PUBLIC


class MemberProfileSerializer(serializers.ModelSerializer):
    """
    Member profile serializer enforcing per-field visibility (Algerian Law 18-07).
    Disallowed keys are completely removed from the serialized output.
    """

    user = PublicUserSerializer(read_only=True)
    teams = serializers.SerializerMethodField()

    # Maps each visibility control field to the profile fields it governs
    VISIBILITY_GROUPS = {
        "photo_visibility": ("photo",),
        "bio_visibility": ("bio",),
        "email_visibility": ("contact_email",),
        "phone_visibility": ("phone",),
        "office_location_visibility": ("office_location",),
        "research_domains_visibility": ("research_domains",),
        "links_visibility": (
            "orcid_id",
            "google_scholar_url",
            "researchgate_url",
            "linkedin_url",
            "website_url",
        ),
    }

    class Meta:
        model = MemberProfile
        fields = [
            "user",
            "slug",
            "teams",
            "photo",
            "photo_visibility",
            "bio",
            "bio_visibility",
            "contact_email",
            "email_visibility",
            "phone",
            "phone_visibility",
            "office_location",
            "office_location_visibility",
            "research_domains",
            "research_domains_visibility",
            "orcid_id",
            "google_scholar_url",
            "researchgate_url",
            "linkedin_url",
            "website_url",
            "links_visibility",
        ]
        read_only_fields = ["user", "slug", "teams"]

    def get_teams(self, obj):
        memberships = obj.user.team_memberships.filter(is_active=True).select_related("team")
        return [
            {
                "id": m.team.id,
                "name": m.team.name,
                "slug": m.team.slug,
                "acronym": m.team.acronym,
                "role_in_team": m.role_in_team,
            }
            for m in memberships
        ]

    def validate_photo(self, value):
        return validate_image_upload(value)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        tier = _get_viewer_tier(request, instance.user_id)

        for vis_field, data_fields in self.VISIBILITY_GROUPS.items():
            vis_level = getattr(instance, vis_field, VisibilityLevel.PRIVATE)
            if not _can_see(vis_level, tier):
                for field_name in data_fields:
                    data.pop(field_name, None)
            # Only the owner or director/admin sees the visibility configuration flags
            if tier != "owner_or_admin":
                data.pop(vis_field, None)

        return data
