from rest_framework.viewsets import ReadOnlyModelViewSet
from rest_framework import permissions
from apps.accounts.permissions import is_approved_user
from .models import UsefulLink
from .serializers import UsefulLinkSerializer


class UsefulLinkViewSet(ReadOnlyModelViewSet):
    """
    Public catalog of useful research links.
    Internal links (is_internal=True) are returned only to logged-in APPROVED members.
    """

    serializer_class = UsefulLinkSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        if is_approved_user(self.request.user):
            return UsefulLink.objects.all()
        return UsefulLink.objects.filter(is_internal=False)
