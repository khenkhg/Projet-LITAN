from django.db.models import Q
from rest_framework import viewsets
from rest_framework.permissions import AllowAny
from apps.accounts.models import AccountStatus, VisibilityLevel
from apps.accounts.permissions import (
    IsApprovedMember,
    IsOwnerOrDirectorOrAdmin,
    is_approved_user,
    is_director_or_admin,
)
from .models import MemberWork
from .serializers import MemberWorkSerializer


class MemberWorkViewSet(viewsets.ModelViewSet):
    """
    Member works (projects, internships, supervisions).
    - Read: only works belonging to APPROVED members, filtered by visibility.
    - Create: approved members only (assigned to themselves unless director/admin).
    - Update/Delete: owner or director/admin only.
    """

    serializer_class = MemberWorkSerializer
    owner_field = "member"

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        if self.action == "create":
            return [IsApprovedMember()]
        return [IsApprovedMember(), IsOwnerOrDirectorOrAdmin()]

    def get_queryset(self):
        user = self.request.user
        qs = MemberWork.objects.select_related("member").filter(
            member__status=AccountStatus.APPROVED
        )
        if is_director_or_admin(user):
            return qs
        if is_approved_user(user):
            return qs.filter(
                Q(visibility__in=[VisibilityLevel.PUBLIC, VisibilityLevel.INTERNAL])
                | Q(member=user)
            )
        return qs.filter(visibility=VisibilityLevel.PUBLIC)

    def perform_create(self, serializer):
        if is_director_or_admin(self.request.user) and "member" in serializer.validated_data:
            serializer.save()
        else:
            serializer.save(member=self.request.user)
