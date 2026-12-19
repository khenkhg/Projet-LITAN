from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission, SAFE_METHODS
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.accounts.permissions import IsApprovedMember
from .models import Offer, OfferStatus
from .serializers import OfferSerializer


class IsOfferOwnerLeaderOrAdmin(BasePermission):
    """
    - Safe methods: open to visitors (queryset hides unvalidated/expired offers).
    - POST: any approved member.
    - PUT/PATCH/DELETE: supervisor, leader of the offer's team, or director/site admin.
    """

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_approved
        )

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        if not (user and user.is_authenticated and user.is_approved):
            return False
        if user.can_manage_site:
            return True
        if obj.team.leader_id == user.id:
            return True
        return obj.supervisor_id == user.id


class OfferViewSet(ModelViewSet):
    """
    Academic offers (stage, PFE, thesis, post-doc) API.
    - Visitors see ONLY validated offers whose deadline >= today (no cron job needed).
    - Supervisors see their own offers (all statuses).
    - Team leaders see their team's offers for validation.
    - Director/site admin see all offers.
    """

    serializer_class = OfferSerializer
    permission_classes = [IsOfferOwnerLeaderOrAdmin]

    def get_queryset(self):
        user = self.request.user
        today = timezone.localdate()
        qs = Offer.objects.select_related("supervisor", "supervisor__profile", "team", "validated_by")

        public_q = Q(status=OfferStatus.VALIDATED, deadline__gte=today)
        if user.is_authenticated and user.is_approved and user.can_manage_site:
            pass
        elif user.is_authenticated and user.is_approved:
            qs = qs.filter(public_q | Q(supervisor=user) | Q(team__leader=user))
        else:
            qs = qs.filter(public_q)

        # Optional filters
        offer_type = self.request.query_params.get("offer_type") or self.request.query_params.get("type")
        if offer_type:
            qs = qs.filter(offer_type=offer_type)

        team = self.request.query_params.get("team")
        if team:
            if team.isdigit():
                qs = qs.filter(team_id=int(team))
            else:
                qs = qs.filter(team__slug=team)

        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)

        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            qs = qs.filter(supervisor=user)

        if self.request.query_params.get("to_review") == "1" and user.is_authenticated and user.is_approved:
            if user.can_manage_site:
                qs = qs.filter(status=OfferStatus.PENDING_REVIEW)
            else:
                qs = qs.filter(status=OfferStatus.PENDING_REVIEW, team__leader=user)

        return qs.order_by("deadline", "-created_at")

    def _ensure_can_validate(self, user, offer):
        if not (user.is_approved and (user.can_manage_site or offer.team.leader_id == user.id)):
            raise PermissionDenied(
                "Seul le responsable de l'équipe ou la direction peut valider ou rejeter cette offre."
            )

    @action(detail=True, methods=["post"], url_path="submit", permission_classes=[IsApprovedMember])
    def submit(self, request, pk=None):
        offer = self.get_object()
        if not (
            request.user.can_manage_site
            or offer.team.leader_id == request.user.id
            or offer.supervisor_id == request.user.id
        ):
            raise PermissionDenied("Vous ne pouvez pas soumettre cette offre.")
        if offer.status not in (OfferStatus.DRAFT, OfferStatus.REJECTED):
            return Response(
                {"detail": "Seule une offre en brouillon ou rejetée peut être soumise."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        offer.status = OfferStatus.PENDING_REVIEW
        offer.save(update_fields=["status", "updated_at"])
        return Response(OfferSerializer(offer).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="validate", permission_classes=[IsApprovedMember])
    def validate_offer(self, request, pk=None):
        offer = self.get_object()
        self._ensure_can_validate(request.user, offer)
        offer.status = OfferStatus.VALIDATED
        offer.validated_by = request.user
        offer.validated_at = timezone.now()
        offer.save(update_fields=["status", "validated_by", "validated_at", "updated_at"])
        return Response(OfferSerializer(offer).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="reject", permission_classes=[IsApprovedMember])
    def reject_offer(self, request, pk=None):
        offer = self.get_object()
        self._ensure_can_validate(request.user, offer)
        offer.status = OfferStatus.REJECTED
        offer.validated_by = request.user
        offer.validated_at = timezone.now()
        offer.save(update_fields=["status", "validated_by", "validated_at", "updated_at"])
        return Response(OfferSerializer(offer).data, status=status.HTTP_200_OK)
