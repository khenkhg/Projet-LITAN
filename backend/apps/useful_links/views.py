from rest_framework.viewsets import ModelViewSet
from rest_framework import permissions
from apps.accounts.permissions import IsDirectorOrAdmin, is_approved_user
from .models import UsefulLink
from .serializers import UsefulLinkSerializer


class UsefulLinkViewSet(ModelViewSet):
    """
    Catalog of useful research links.
    - Read: public (AllowAny); internal links (is_internal=True) are returned
      only to logged-in APPROVED members.
    - Create/Update/Delete: approved director or site admin only.
    """

    serializer_class = UsefulLinkSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsDirectorOrAdmin()]

    def get_queryset(self):
        if is_approved_user(self.request.user):
            return UsefulLink.objects.all()
        return UsefulLink.objects.filter(is_internal=False)
