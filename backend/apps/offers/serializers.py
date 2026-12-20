from rest_framework import serializers
from .models import Offer, OfferType, OfferStatus


class OfferSerializer(serializers.ModelSerializer):
    class Meta:
        model = Offer
        fields = [
            "id", "title", "offer_type", "description", "requirements",
            "supervisor", "team", "duration", "deadline", "contact_email",
            "status", "validated_by", "validated_at", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "validated_by", "validated_at", "created_at", "updated_at"]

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