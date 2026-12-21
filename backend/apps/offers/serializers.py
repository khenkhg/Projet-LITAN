from rest_framework import serializers
from apps.accounts.models import AccountStatus
from .models import Offer, OfferType, OfferStatus


class OfferSerializer(serializers.ModelSerializer):
    supervisor_name = serializers.SerializerMethodField()
    team_name = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = [
            "id", "title", "offer_type", "description", "requirements",
            "supervisor", "supervisor_name", "team", "team_name",
            "duration", "deadline", "contact_email",
            "status", "validated_by", "validated_at", "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "supervisor_name", "team_name",
            "validated_by", "validated_at", "created_at", "updated_at",
        ]

    def get_supervisor_name(self, obj):
        if obj.supervisor and obj.supervisor.status == AccountStatus.APPROVED:
            return obj.supervisor.get_full_name() or ""
        return ""

    def get_team_name(self, obj):
        return obj.team.name if obj.team else ""

    def validate_offer_type(self, value):
        # Ensure offer_type is a valid choice
        choices = dict(OfferType.choices).keys()
        if value not in choices:
            raise serializers.ValidationError("Type d'offre invalide.")
        return value

    def validate_status(self, value):
        # Ensure status is a valid choice
        choices = dict(OfferStatus.choices).keys()
        if value not in choices:
            raise serializers.ValidationError("Statut invalide.")
        return value