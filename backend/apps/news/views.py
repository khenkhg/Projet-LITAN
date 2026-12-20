from rest_framework.viewsets import ReadOnlyModelViewSet
from rest_framework import permissions
from .models import News
from .serializers import NewsSerializer


class NewsViewSet(ReadOnlyModelViewSet):
    queryset = News.objects.filter(is_published=True)
    serializer_class = NewsSerializer
    permission_classes = [permissions.AllowAny]
