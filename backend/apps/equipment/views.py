from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import BasePermission, SAFE_METHODS
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.accounts.permissions import IsDirectorOrAdmin
from .models import Equipment, EquipmentPhoto
from .serializers import EquipmentSerializer, EquipmentPhotoSerializer


class IsDirectorOrAdminOrReadOnly(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_approved
            and request.user.can_manage_site
        )


class EquipmentViewSet(ModelViewSet):
    """
    Equipment and research platforms API.
    - Public sees operational equipment.
    - Director/site admin can manage equipment and upload/delete photos.
    - booking_url is preserved as nullable for Phase 2 external integration.
    """

    lookup_field = "slug"
    serializer_class = EquipmentSerializer
    permission_classes = [IsDirectorOrAdminOrReadOnly]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        user = self.request.user
        qs = Equipment.objects.prefetch_related("photos")
        if not (user.is_authenticated and user.is_approved and user.can_manage_site):
            qs = qs.filter(is_operational=True)

        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category__iexact=category)

        return qs.order_by("category", "name")

    @action(
        detail=True,
        methods=["post"],
        url_path="photos",
        permission_classes=[IsDirectorOrAdmin],
        parser_classes=[MultiPartParser, FormParser],
    )
    def upload_photo(self, request, slug=None):
        equipment = self.get_object()
        serializer = EquipmentPhotoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        photo = serializer.save(equipment=equipment)
        return Response(EquipmentPhotoSerializer(photo).data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["delete"],
        url_path=r"photos/(?P<photo_id>\d+)",
        permission_classes=[IsDirectorOrAdmin],
    )
    def delete_photo(self, request, slug=None, photo_id=None):
        equipment = self.get_object()
        try:
            photo = equipment.photos.get(pk=photo_id)
        except EquipmentPhoto.DoesNotExist:
            raise NotFound("Photo introuvable.")
        photo.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
