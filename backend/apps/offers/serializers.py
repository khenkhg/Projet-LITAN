from rest_framework import serializers
from apps.accounts.models import User, AccountStatus
from apps.teams.models import Team
from .models import Offer, OfferStatus


class OfferSerializer(serializers.ModelSerializer):
    supervisor_name = serializers.SerializerMethodField()
    supervisor_slug = serializers.SerializerMethodField()
    team_name = serializers.CharField(source="team.name", read_only=True)
    team_slug = serializers.CharField(source="team.slug", read_only=True)
    team_id = serializers.PrimaryKeyRelatedField(queryset=Team.objects.all(), source="team")
    supervisor_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(status=AccountStatus.APPROVED),
        source="supervisor",
        required=False,
        allow_null=True,
    )
    offer_type_display = serializers.CharField(source="get_offer_type_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    validated_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = [
            "id",
            "title",
            "offer_type",
            "offer_type_display",
            "description",
            "requirements",
            "supervisor_id",
            "supervisor_name",
            "supervisor_slug",
            "team_id",
            "team_name",
            "team_slug",
            "duration",
            "deadline",
            "contact_email",
            "status",
            "status_display",
            "validated_by",
            "validated_by_name",
            "validated_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["validated_by", "validated_at", "created_at", "updated_at"]

    def get_supervisor_name(self, obj) -> str:
        if obj.supervisor and obj.supervisor.status == AccountStatus.APPROVED:
            return obj.supervisor.get_full_name() or obj.supervisor.email
        return ""

    def get_supervisor_slug(self, obj) -> str:
        if (
            obj.supervisor
            and obj.supervisor.status == AccountStatus.APPROVED
            and hasattr(obj.supervisor, "profile")
            and obj.supervisor.profile
        ):
            return obj.supervisor.profile.slug
        return ""

    def get_validated_by_name(self, obj) -> str:
        if obj.validated_by:
            return obj.validated_by.get_full_name() or obj.validated_by.email
        return ""

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        # Never expose PENDING/REJECTED supervisor IDs
        if instance.supervisor and instance.supervisor.status != AccountStatus.APPROVED:
            ret["supervisor_id"] = None
        return ret

    def validate_status(self, value):
        # Direct validation via create/update is blocked — use /validate/ or /reject/ actions
        if value == OfferStatus.VALIDATED and not (
            self.instance and self.instance.status == OfferStatus.VALIDATED
        ):
            raise serializers.ValidationError(
                "Utilisez l'action de validation dédiée pour publier une offre."
            )
        return value

    def create(self, validated_data):
        request = self.context.get("request")
        user = request.user if request else None
        if user and user.is_authenticated:
            if not validated_data.get("supervisor"):
                validated_data["supervisor"] = user
            elif not user.can_manage_site and validated_data["supervisor"] != user:
                # Regular members create offers supervised by themselves
                validated_data["supervisor"] = user
            if not validated_data.get("contact_email"):
                validated_data["contact_email"] = user.email

        # Force non-privileged new offers into DRAFT or PENDING_REVIEW
        if validated_data.get("status") not in (OfferStatus.DRAFT, OfferStatus.PENDING_REVIEW):
            validated_data["status"] = OfferStatus.PENDING_REVIEW
        return super().create(validated_data)
