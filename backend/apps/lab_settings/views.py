from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsDirectorOrAdmin
from .models import LabSettings
from .serializers import LabSettingsSerializer


class LabSettingsView(APIView):
    """
    Singleton laboratory presentation and contact settings.
    - GET: public (AllowAny).
    - PATCH / PUT: approved director or site admin only.
    """

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsDirectorOrAdmin()]

    def get(self, request):
        obj = LabSettings.get()
        return Response(LabSettingsSerializer(obj).data)

    def patch(self, request):
        obj = LabSettings.get()
        serializer = LabSettingsSerializer(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def put(self, request):
        obj = LabSettings.get()
        serializer = LabSettingsSerializer(obj, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
