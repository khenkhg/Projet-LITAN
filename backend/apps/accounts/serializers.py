from rest_framework import serializers
from config.validators import validate_image_upload
from .models import User, MemberProfile, VisibilityLevel, AccountStatus, MemberType
from apps.teams.models import Team


class PendingUserSerializer(serializers.ModelSerializer):
    """Serializer for displaying users waiting for director/admin validation."""

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "date_joined",
            "status",
        ]


class AccountApprovalSerializer(serializers.Serializer):
    """Serializer for approving a pending account."""

    member_type = serializers.ChoiceField(
        choices=MemberType.choices,
        required=False,
        default=MemberType.PERMANENT,
    )
    team_id = serializers.IntegerField(required=False, allow_null=True)


class MemberProfileSerializer(serializers.ModelSerializer):
    """
    Serializer enforcing Algerian Law 18-07 privacy rules:
    - PUBLIC: visible to all visitors.
    - INTERNAL: visible only to approved authenticated members.
    - PRIVATE: visible only to profile owner and director/site_admin.
    """

    user_id = serializers.IntegerField(source="user.id", read_only=True)
    email = serializers.SerializerMethodField()
    first_name = serializers.CharField(source="user.first_name", read_only=True)
    last_name = serializers.CharField(source="user.last_name", read_only=True)
    full_name = serializers.SerializerMethodField()
    member_type = serializers.CharField(source="user.member_type", read_only=True)
    team = serializers.SerializerMethodField()

    class Meta:
        model = MemberProfile
        fields = [
            "user_id",
            "slug",
            "first_name",
            "last_name",
            "full_name",
            "email",
            "member_type",
            "team",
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

    def get_full_name(self, obj) -> str:
        return obj.user.get_full_name() or obj.user.email

    def get_team(self, obj):
        # User may belong to a team as member or leader
        membership = obj.user.team_memberships.filter(is_active=True).select_related("team").first()
        team = membership.team if membership else obj.user.led_teams.first()
        if team:
            return {
                "id": team.id,
                "name": team.name,
                "slug": team.slug,
                "acronym": getattr(team, "acronym", ""),
            }
        return None

    def _can_view(self, visibility: str) -> bool:
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return visibility == VisibilityLevel.PUBLIC

        req_user = request.user
        if not req_user.is_approved:
            return visibility == VisibilityLevel.PUBLIC

        # Owner or Director/Admin can see all fields
        if hasattr(self, "instance") and self.instance:
            if req_user == self.instance.user or req_user.can_manage_site:
                return True

        if visibility == VisibilityLevel.PUBLIC:
            return True
        elif visibility == VisibilityLevel.INTERNAL:
            return True
        return False

    def get_email(self, obj):
        if self._can_view(obj.email_visibility):
            return obj.contact_email or obj.user.email
        return None

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        request = self.context.get("request")
        req_user = request.user if request and request.user.is_authenticated else None
        is_owner_or_admin = bool(
            req_user and req_user.is_approved and (req_user == instance.user or req_user.can_manage_site)
        )

        # Mask fields according to visibility level
        if not is_owner_or_admin:
            # Photo
            if not self._can_view(instance.photo_visibility):
                ret["photo"] = None
            # Bio
            if not self._can_view(instance.bio_visibility):
                ret["bio"] = ""
            # Contact Email
            if not self._can_view(instance.email_visibility):
                ret["contact_email"] = ""
                ret["email"] = None
            # Phone
            if not self._can_view(instance.phone_visibility):
                ret["phone"] = ""
            # Office location
            if not self._can_view(instance.office_location_visibility):
                ret["office_location"] = ""
            # Research domains
            if not self._can_view(instance.research_domains_visibility):
                ret["research_domains"] = ""
            # Links
            if not self._can_view(instance.links_visibility):
                ret["orcid_id"] = ""
                ret["google_scholar_url"] = ""
                ret["researchgate_url"] = ""
                ret["linkedin_url"] = ""
                ret["website_url"] = ""

            # Never leak visibility choices to external viewers
            for key in [
                "photo_visibility",
                "bio_visibility",
                "email_visibility",
                "phone_visibility",
                "office_location_visibility",
                "research_domains_visibility",
                "links_visibility",
            ]:
                ret.pop(key, None)

        return ret


class MemberProfileUpdateSerializer(serializers.ModelSerializer):
    """Serializer for members updating their own profile and visibilities."""

    class Meta:
        model = MemberProfile
        fields = [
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

    def validate_photo(self, value):
        return validate_image_upload(value)
