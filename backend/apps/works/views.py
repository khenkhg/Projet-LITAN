from django.db.models import Q
from rest_framework.viewsets import ModelViewSet
from rest_framework.permissions import BasePermission, SAFE_METHODS
from .models import MemberWork
from .serializers import MemberWorkSerializer
from apps.accounts.models import VisibilityLevel, AccountStatus
from apps.accounts.permissions import IsApprovedMember


class IsWorkOwnerOrAdmin(BasePermission):
    """
    Safe methods allowed to everyone (filtered by queryset).
    Create requires an approved member.
    Update and delete require being the work owner or site admin/director.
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
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_approved
            and (request.user == obj.member or request.user.can_manage_site)
        )


class MemberWorkViewSet(ModelViewSet):
    """
    CRUD endpoint for member works (projects, internships, supervisions).
    Respects Law 18-07 privacy:
    - Visitors see only PUBLIC works of APPROVED members.
    - Logged-in approved members see PUBLIC + INTERNAL works of APPROVED members.
    - Owners & Director/Admin see all works including PRIVATE.
    - PENDING/REJECTED members works are never shown to the public.
    """

    serializer_class = MemberWorkSerializer
    permission_classes = [IsWorkOwnerOrAdmin]

    def get_queryset(self):
        user = self.request.user
        qs = MemberWork.objects.select_related("member", "member__profile")

        # Public listing: only approved members
        if not (user.is_authenticated and user.can_manage_site):
            qs = qs.filter(member__status=AccountStatus.APPROVED)

        # Filter by visibility depending on role
        if not user.is_authenticated or not user.is_approved:
            # Visitor: only PUBLIC
            qs = qs.filter(visibility=VisibilityLevel.PUBLIC)
        elif not user.can_manage_site:
            # Authenticated approved member: PUBLIC + INTERNAL, or their own PRIVATE
            qs = qs.filter(
                Q(visibility__in=[VisibilityLevel.PUBLIC, VisibilityLevel.INTERNAL])
                | Q(member=user)
            )

        # Optional query filters
        member_slug = self.request.query_params.get("member_slug")
        if member_slug:
            qs = qs.filter(member__profile__slug=member_slug)

        member_id = self.request.query_params.get("member_id")
        if member_id:
            qs = qs.filter(member_id=member_id)

        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category=category)

        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)

        return qs.order_by("order", "-start_date")
