from rest_framework.permissions import BasePermission, SAFE_METHODS
from rest_framework.viewsets import ModelViewSet
from .models import UsefulLink
from .serializers import UsefulLinkSerializer


class IsAdminOrReadOnly(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_approved
            and request.user.can_manage_site
        )


class UsefulLinkViewSet(ModelViewSet):
    """
    Useful research links API.
    - Visitors & unapproved users see only public links (is_internal=False).
    - Approved members see both public and members-only links.
    - Director/site admin can create, edit, and delete links without a developer.
    """

    serializer_class = UsefulLinkSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        qs = UsefulLink.objects.all()

        if not (user.is_authenticated and user.is_approved):
            qs = qs.filter(is_internal=False)

        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category__iexact=category)

        is_internal = self.request.query_params.get("is_internal")
        if is_internal in ("true", "false") and user.is_authenticated and user.is_approved:
            qs = qs.filter(is_internal=(is_internal == "true"))

        return qs.order_by("category", "order", "title")
