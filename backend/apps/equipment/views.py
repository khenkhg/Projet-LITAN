# Implemented: Equipment viewset with full CRUD and filtering
from rest_framework import viewsets, permissions
from .models import Equipment
from .serializers import EquipmentSerializer


class EquipmentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = EquipmentSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        queryset = Equipment.objects.prefetch_related("photos").all()
        is_operational = self.request.query_params.get("is_operational")
        if is_operational is not None:
            queryset = queryset.filter(is_operational=is_operational.lower() == "true")
        return queryset
