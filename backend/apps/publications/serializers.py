from rest_framework import serializers
from .models import Publication, PublicationAuthor, PublicationType


class PublicationSerializer(serializers.ModelSerializer):
    created_by = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = Publication
        fields = [
            "id", "title", "publication_type", "year", "publication_date",
            "venue", "volume", "issue", "pages", "doi", "url", "abstract",
            "teams", "created_by", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_by", "created_at", "updated_at"]

    def validate_doi(self, value):
        # DOI: null (not blank string) when absent — unique constraint is safe
        if value and value.strip() == "":
            return None
        return value


class PublicationAuthorSerializer(serializers.ModelSerializer):
    class Meta:
        model = PublicationAuthor
        fields = [
            "id", "publication", "member", "author_name", "order",
        ]
        read_only_fields = ["id", "publication"]

    def validate_order(self, value):
        if value < 1:
            raise serializers.ValidationError("L'ordre doit être au moins 1.")
        return value