from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.permissions import (
    IsApprovedMember,
    is_approved_user,
    is_director_or_admin,
)
from .models import Offer, OfferStatus
from .serializers import OfferSerializer


class IsOfferOwnerOrTeamLeaderOrDirector(permissions.BasePermission):
    """
    Allows editing/deleting an offer only by its supervisor, the leader of its
    team, or an approved Director / Site Admin.
    """

    message = "Vous ne pouvez modifier que vos propres offres ou celles de votre équipe."

    def has_permission(self, request, view):
        return is_approved_user(request.user)

    def has_object_permission(self, request, view, obj):
        user = request.user
        if is_director_or_admin(user):
            return True
        if obj.supervisor_id and obj.supervisor_id == user.id:
            return True
        if obj.team_id and obj.team.leader_id == user.id:
            return True
        return False


class OfferViewSet(viewsets.ModelViewSet):
    """
    Academic offers (stages, PFE, thèses, post-docs).
    - Public/pending/rejected viewers see ONLY VALIDATED offers whose deadline >= today.
    - Approved members also see their own offers and (if team leader) their team's offers.
    - Directors / site admins see all offers.
    """

    serializer_class = OfferSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        if self.action == "create":
            return [IsApprovedMember()]
        return [IsApprovedMember(), IsOfferOwnerOrTeamLeaderOrDirector()]

    def get_queryset(self):
        user = self.request.user
        today = timezone.localdate()
        queryset = Offer.objects.select_related("team", "supervisor")
        public_filter = Q(status=OfferStatus.VALIDATED, deadline__gte=today)

        if is_director_or_admin(user):
            status_filter = self.request.query_params.get("status")
            if status_filter:
                queryset = queryset.filter(status=status_filter)
            return queryset

        if is_approved_user(user):
            visible = queryset.filter(
                public_filter | Q(supervisor=user) | Q(team__leader=user)
            ).distinct()
            status_filter = self.request.query_params.get("status")
            if status_filter:
                visible = visible.filter(status=status_filter)
            return visible

        # Visitors, pending, and rejected users can NEVER bypass public filter
        return queryset.filter(public_filter)

    def _can_validate_offer(self, user, team):
        if is_director_or_admin(user):
            return True
        return bool(team and team.leader_id == user.id)

    def perform_create(self, serializer):
        user = self.request.user
        team = serializer.validated_data.get("team")
        extra = {}
        if not is_director_or_admin(user) or not serializer.validated_data.get("supervisor"):
            extra["supervisor"] = user
        requested_status = serializer.validated_data.get("status", OfferStatus.DRAFT)
        if requested_status in (OfferStatus.VALIDATED, OfferStatus.REJECTED) and not self._can_validate_offer(user, team):
            extra["status"] = OfferStatus.PENDING_REVIEW
        elif requested_status == OfferStatus.VALIDATED:
            extra["validated_by"] = user
            extra["validated_at"] = timezone.now()
        serializer.save(**extra)

    def perform_update(self, serializer):
        user = self.request.user
        team = serializer.validated_data.get("team", serializer.instance.team)
        requested_status = serializer.validated_data.get("status", serializer.instance.status)
        if requested_status in (OfferStatus.VALIDATED, OfferStatus.REJECTED) and not self._can_validate_offer(user, team):
            serializer.save(status=OfferStatus.PENDING_REVIEW)
        elif requested_status == OfferStatus.VALIDATED and serializer.instance.status != OfferStatus.VALIDATED:
            serializer.save(validated_by=user, validated_at=timezone.now())
        else:
            serializer.save()

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        """Owner, team leader, or director submits a draft/rejected offer for review."""
        offer = self.get_object()
        if offer.status not in (OfferStatus.DRAFT, OfferStatus.REJECTED):
            return Response(
                {"detail": "Seule une offre en brouillon ou rejetée peut être soumise."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        offer.status = OfferStatus.PENDING_REVIEW
        offer.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(offer).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def validate(self, request, pk=None):
        """Team leader of the offer's team or director/admin validates & publishes the offer."""
        offer = self.get_object()
        if not self._can_validate_offer(request.user, offer.team):
            return Response(
                {"detail": "Seul le responsable d'équipe ou le directeur peut valider cette offre."},
                status=status.HTTP_403_FORBIDDEN,
            )
        offer.status = OfferStatus.VALIDATED
        offer.validated_by = request.user
        offer.validated_at = timezone.now()
        offer.save(update_fields=["status", "validated_by", "validated_at", "updated_at"])
        return Response(self.get_serializer(offer).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        """Team leader of the offer's team or director/admin rejects the offer."""
        offer = self.get_object()
        if not self._can_validate_offer(request.user, offer.team):
            return Response(
                {"detail": "Seul le responsable d'équipe ou le directeur peut rejeter cette offre."},
                status=status.HTTP_403_FORBIDDEN,
            )
        offer.status = OfferStatus.REJECTED
        offer.validated_by = request.user
        offer.validated_at = timezone.now()
        offer.save(update_fields=["status", "validated_by", "validated_at", "updated_at"])
        return Response(self.get_serializer(offer).data, status=status.HTTP_200_OK)
