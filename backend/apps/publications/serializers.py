from django.db import transaction
from rest_framework import serializers
from apps.accounts.models import AccountStatus, User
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


class PublicationAuthorWriteSerializer(serializers.Serializer):
    """Write-only input item for creating/updating ordered publication authors."""

    author_name = serializers.CharField(max_length=200)
    member = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(status=AccountStatus.APPROVED),
        required=False,
        allow_null=True,
    )
    order = serializers.IntegerField(min_value=1, required=False)

    def validate_author_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Le nom de l'auteur est requis.")
        return cleaned


class PublicationSerializer(serializers.ModelSerializer):
    created_by = serializers.PrimaryKeyRelatedField(read_only=True)
    authors = PublicationAuthorSerializer(many=True, read_only=True)
    authors_data = PublicationAuthorWriteSerializer(many=True, write_only=True, required=False)
    team_details = serializers.SerializerMethodField()

    class Meta:
        model = Publication
        fields = [
            "id", "title", "publication_type", "year", "publication_date",
            "venue", "volume", "issue", "pages", "doi", "url", "abstract",
            "teams", "team_details", "authors", "authors_data",
            "created_by", "created_at", "updated_at",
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
        return value.strip() if value is not None else None

    def _sync_authors(self, publication, authors_data):
        publication.authors.all().delete()
        created_authors = []
        for idx, item in enumerate(authors_data, start=1):
            created_authors.append(
                PublicationAuthor.objects.create(
                    publication=publication,
                    author_name=item["author_name"],
                    member=item.get("member"),
                    order=idx,
                )
            )
        return created_authors

    def _snapshot_teams_from_authors(self, publication, authors):
        team_ids = set()
        for author in authors:
            if author.member_id:
                member_team_ids = author.member.team_memberships.filter(
                    is_active=True
                ).values_list("team_id", flat=True)
                team_ids.update(member_team_ids)
        if team_ids:
            publication.teams.set(team_ids)

    @transaction.atomic
    def create(self, validated_data):
        authors_data = validated_data.pop("authors_data", None)
        teams = validated_data.pop("teams", None)
        request = self.context.get("request")
        if request and request.user and request.user.is_authenticated:
            validated_data["created_by"] = request.user

        publication = Publication.objects.create(**validated_data)

        created_authors = []
        if authors_data is not None:
            created_authors = self._sync_authors(publication, authors_data)

        if teams is not None:
            publication.teams.set(teams)
        elif created_authors:
            self._snapshot_teams_from_authors(publication, created_authors)

        return publication

    @transaction.atomic
    def update(self, instance, validated_data):
        authors_data = validated_data.pop("authors_data", None)
        teams = validated_data.pop("teams", None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if authors_data is not None:
            self._sync_authors(instance, authors_data)
        if teams is not None:
            instance.teams.set(teams)

        return instance
