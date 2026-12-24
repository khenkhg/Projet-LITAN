from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from apps.accounts.permissions import IsDirectorOrAdmin
from .models import Equipment, EquipmentPhoto
from .serializers import EquipmentPhotoSerializer, EquipmentSerializer


class EquipmentViewSet(viewsets.ModelViewSet):
    """
    Laboratory equipment & platforms endpoint:
    - Read: public (AllowAny), with nested ordered photos.
    - Write (equipment & photos): approved director or site admin only.
    """

    serializer_class = EquipmentSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsDirectorOrAdmin()]

    def get_queryset(self):
        queryset = Equipment.objects.prefetch_related("photos").all()
        is_operational = self.request.query_params.get("is_operational")
        if is_operational is not None:
            queryset = queryset.filter(is_operational=is_operational.lower() == "true")
        return queryset

    @action(
        detail=True,
        methods=["post"],
        url_path="photos",
        parser_classes=[MultiPartParser, FormParser],
    )
    def upload_photo(self, request, pk=None):
        """Upload a validated photo for this equipment (director/site admin only)."""
        equipment = self.get_object()
        serializer = EquipmentPhotoSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        photo = serializer.save(equipment=equipment)
        return Response(
            EquipmentPhotoSerializer(photo, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(
        detail=True,
        methods=["delete"],
        url_path=r"photos/(?P<photo_id>\d+)",
    )
    def delete_photo(self, request, pk=None, photo_id=None):
        """Delete a photo belonging to this equipment (director/site admin only)."""
        equipment = self.get_object()
        photo = get_object_or_404(EquipmentPhoto, pk=photo_id, equipment=equipment)
        photo.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
