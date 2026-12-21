from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets, permissions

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
        if requested_status == OfferStatus.VALIDATED and not self._can_validate_offer(user, team):
            extra["status"] = OfferStatus.PENDING_REVIEW
        serializer.save(**extra)

    def perform_update(self, serializer):
        user = self.request.user
        team = serializer.validated_data.get("team", serializer.instance.team)
        requested_status = serializer.validated_data.get("status", serializer.instance.status)
        if requested_status == OfferStatus.VALIDATED and not self._can_validate_offer(user, team):
            serializer.save(status=OfferStatus.PENDING_REVIEW)
        else:
            serializer.save()
