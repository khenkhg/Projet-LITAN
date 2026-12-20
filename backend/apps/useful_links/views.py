from rest_framework.viewsets import ReadOnlyModelViewSet
from rest_framework import permissions
from .models import UsefulLink
from .serializers import UsefulLinkSerializer


class UsefulLinkViewSet(ReadOnlyModelViewSet):
    queryset = UsefulLink.objects.filter(is_internal=False)
    serializer_class = UsefulLinkSerializer
    permission_classes = [permissions.AllowAny]
