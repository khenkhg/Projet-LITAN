# Implemented: Offer viewset with full CRUD and status filtering
from rest_framework import viewsets, status, permissions
from rest_framework.response import Response
from .models import Offer, OfferType, OfferStatus
from .serializers import OfferSerializer


class OfferViewSet(viewsets.ModelViewSet):
    serializer_class = OfferSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        queryset = Offer.objects.all()
        status_filter = self.request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return queryset

    def perform_create(self, serializer):
        serializer.save()
