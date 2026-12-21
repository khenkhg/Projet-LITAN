from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from .models import LabSettings


class LabSettingsView(APIView):
    """Public laboratory presentation and contact information."""

    permission_classes = [AllowAny]

    def get(self, request):
        obj = LabSettings.get()
        return Response(
            {
                "name": obj.name,
                "presentation": obj.presentation,
                "contact_email": obj.contact_email,
                "contact_phone": obj.contact_phone,
                "address": obj.address,
                "map_embed_url": obj.map_embed_url,
            }
        )
