from rest_framework import serializers
from .models import Team, TeamMembership, TeamSlugRedirect
from apps.accounts.models import User, AccountStatus, VisibilityLevel


class TeamMemberItemSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    full_name = serializers.SerializerMethodField()
    profile_slug = serializers.SerializerMethodField()
    photo = serializers.SerializerMethodField()

    class Meta:
        model = TeamMembership
        fields = [
            "id",
            "user_id",
            "full_name",
            "profile_slug",
            "photo",
            "role_in_team",
            "joined_at",
            "is_active",
        ]

    def get_full_name(self, obj) -> str:
        return obj.user.get_full_name() or obj.user.email

    def get_profile_slug(self, obj) -> str:
        if hasattr(obj.user, "profile") and obj.user.profile:
            return obj.user.profile.slug
        return ""

    def get_photo(self, obj):
        profile = getattr(obj.user, "profile", None)
        if not profile or not profile.photo:
            return None
        vis = profile.photo_visibility
        if vis == VisibilityLevel.PUBLIC:
            return profile.photo.url
        request = self.context.get("request")
        req_user = request.user if request and request.user.is_authenticated else None
        if req_user and req_user.is_approved:
            if vis == VisibilityLevel.INTERNAL:
                return profile.photo.url
            if req_user == obj.user or req_user.can_manage_site:
                return profile.photo.url
        return None


class TeamListSerializer(serializers.ModelSerializer):
    leader_name = serializers.SerializerMethodField()
    leader_slug = serializers.SerializerMethodField()
    members_count = serializers.SerializerMethodField()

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
            "leader_name",
            "leader_slug",
            "members_count",
            "created_at",
            "updated_at",
        ]

    def get_leader_name(self, obj) -> str:
        if obj.leader:
            return obj.leader.get_full_name() or obj.leader.email
        return ""

    def get_leader_slug(self, obj) -> str:
        if obj.leader and hasattr(obj.leader, "profile") and obj.leader.profile:
            return obj.leader.profile.slug
        return ""

    def get_members_count(self, obj) -> int:
        return obj.memberships.filter(
            user__status=AccountStatus.APPROVED, is_active=True
        ).count()


class TeamDetailSerializer(serializers.ModelSerializer):
    leader_name = serializers.SerializerMethodField()
    leader_slug = serializers.SerializerMethodField()
    members = serializers.SerializerMethodField()
    publications_count = serializers.SerializerMethodField()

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
            "leader_name",
            "leader_slug",
            "members",
            "publications_count",
            "created_at",
            "updated_at",
        ]

    def get_leader_name(self, obj) -> str:
        if obj.leader:
            return obj.leader.get_full_name() or obj.leader.email
        return ""

    def get_leader_slug(self, obj) -> str:
        if obj.leader and hasattr(obj.leader, "profile") and obj.leader.profile:
            return obj.leader.profile.slug
        return ""

    def get_members(self, obj):
        active_memberships = obj.memberships.filter(
            user__status=AccountStatus.APPROVED, is_active=True
        ).select_related("user", "user__profile")
        return TeamMemberItemSerializer(active_memberships, many=True, context=self.context).data

    def get_publications_count(self, obj) -> int:
        return obj.publications.count()


class TeamCreateUpdateSerializer(serializers.ModelSerializer):
    """Used by Director and Site Admin to create or fully edit teams."""

    leader_id = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = Team
        fields = [
            "id",
            "name",
            "slug",
            "acronym",
            "description",
            "research_axes",
            "leader_id",
        ]

    def validate_leader_id(self, value):
        if value is not None:
            try:
                leader = User.objects.get(pk=value, status=AccountStatus.APPROVED)
                return leader.id
            except User.DoesNotExist:
                raise serializers.ValidationError("Le responsable spécifié est introuvable ou non approuvé.")
        return None

    def create(self, validated_data):
        leader_id = validated_data.pop("leader_id", None)
        team = Team(**validated_data)
        if leader_id:
            team.leader_id = leader_id
        team.save()
        return team

    def update(self, instance, validated_data):
        old_slug = instance.slug
        new_slug = validated_data.get("slug", old_slug)

        if "leader_id" in validated_data:
            instance.leader_id = validated_data.pop("leader_id")

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        # If slug changed, record redirect
        if new_slug != old_slug:
            TeamSlugRedirect.objects.update_or_create(
                old_slug=old_slug, defaults={"team": instance}
            )

        return instance


class TeamLeaderUpdateSerializer(serializers.ModelSerializer):
    """Restricted serializer for team leaders: only description and research_axes."""

    class Meta:
        model = Team
        fields = [
            "description",
            "research_axes",
        ]


class TeamMergeSerializer(serializers.Serializer):
    """Serializer for merging a team into another."""

    target_team_id = serializers.IntegerField()
    keep_source_leader = serializers.BooleanField(default=False)

    def validate_target_team_id(self, value):
        try:
            return Team.objects.get(pk=value)
        except Team.DoesNotExist:
            raise serializers.ValidationError("L'équipe cible est introuvable.")
