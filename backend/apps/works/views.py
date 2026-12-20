# Implemented: MemberWork viewset with full CRUD
from rest_framework import viewsets
from .models import MemberWork
from .serializers import MemberWorkSerializer


class MemberWorkViewSet(viewsets.ModelViewSet):
    queryset = MemberWork.objects.all()
    serializer_class = MemberWorkSerializer
