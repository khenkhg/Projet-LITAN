from rest_framework import serializers
from apps.accounts.models import AccountStatus
from .models import Publication, PublicationAuthor


class PublicAuthorMemberSerializer(serializers.Serializer):
    """Safe public summary of a lab member linked to a publication author."""

    id = serializers.IntegerField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()
    full_name = serializers.SerializerMethodField()
    slug = serializers.SerializerMethodField()

    def get_full_name(self, obj):
        return obj.get_full_name() or ""

    def get_slug(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.slug if profile else None


class PublicationAuthorSerializer(serializers.ModelSerializer):
    member = serializers.SerializerMethodField()

    class Meta:
        model = PublicationAuthor
        fields = ["id", "publication", "member", "author_name", "order"]
        read_only_fields = ["id", "publication"]

    def get_member(self, obj):
        member = obj.member
        if not member or member.status != AccountStatus.APPROVED:
            return None
        return PublicAuthorMemberSerializer(member).data

    def validate_order(self, value):
        if value < 1:
            raise serializers.ValidationError("L'ordre doit être au moins 1.")
        return value


class PublicationSerializer(serializers.ModelSerializer):
    created_by = serializers.PrimaryKeyRelatedField(read_only=True)
    authors = PublicationAuthorSerializer(many=True, read_only=True)
    team_details = serializers.SerializerMethodField()

    class Meta:
        model = Publication
        fields = [
            "id", "title", "publication_type", "year", "publication_date",
            "venue", "volume", "issue", "pages", "doi", "url", "abstract",
            "teams", "team_details", "authors", "created_by", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_by", "authors", "team_details", "created_at", "updated_at"]

    def get_team_details(self, obj):
        return [
            {"id": t.id, "name": t.name, "slug": t.slug, "acronym": t.acronym}
            for t in obj.teams.all()
        ]

    def validate_doi(self, value):
        # DOI: null (not blank string) when absent — unique constraint is safe
        if value is not None and value.strip() == "":
            return None
        return value
