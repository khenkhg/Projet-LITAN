from django.db import transaction
from rest_framework import serializers
from .models import Publication, PublicationAuthor, PublicationType
from .crossref import clean_doi
from apps.accounts.models import User, AccountStatus
from apps.teams.models import Team


class PublicationTeamSerializer(serializers.ModelSerializer):
    class Meta:
        model = Team
        fields = ["id", "name", "slug", "acronym"]


class PublicationAuthorSerializer(serializers.ModelSerializer):
    member_id = serializers.IntegerField(source="member.id", read_only=True, allow_null=True)
    member_name = serializers.SerializerMethodField()
    member_slug = serializers.SerializerMethodField()

    class Meta:
        model = PublicationAuthor
        fields = [
            "id",
            "member",
            "member_id",
            "member_name",
            "member_slug",
            "author_name",
            "order",
        ]
        extra_kwargs = {
            "order": {"required": False},
            "member": {"required": False, "allow_null": True},
        }

    def validate_author_name(self, value):
        cleaned = (value or "").strip()
        if not cleaned:
            raise serializers.ValidationError("Le nom de l'auteur ne peut pas être vide.")
        return cleaned

    def validate_member(self, value):
        if value is not None and value.status != AccountStatus.APPROVED:
            raise serializers.ValidationError("L'auteur lié doit être un membre approuvé.")
        return value

    def get_member_name(self, obj) -> str:
        # Never expose PENDING/REJECTED user info
        if obj.member and obj.member.status == AccountStatus.APPROVED:
            return obj.member.get_full_name() or obj.member.email
        return ""

    def get_member_slug(self, obj) -> str:
        if (
            obj.member
            and obj.member.status == AccountStatus.APPROVED
            and hasattr(obj.member, "profile")
            and obj.member.profile
        ):
            return obj.member.profile.slug
        return ""

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        # Never leak PENDING/REJECTED user IDs in public author lists
        if instance.member and instance.member.status != AccountStatus.APPROVED:
            ret["member"] = None
            ret["member_id"] = None
        return ret


class PublicationSerializer(serializers.ModelSerializer):
    authors = PublicationAuthorSerializer(many=True, required=False)
    teams = PublicationTeamSerializer(many=True, read_only=True)
    team_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
    )
    created_by_name = serializers.SerializerMethodField()
    publication_type_display = serializers.CharField(
        source="get_publication_type_display", read_only=True
    )

    class Meta:
        model = Publication
        fields = [
            "id",
            "title",
            "publication_type",
            "publication_type_display",
            "year",
            "publication_date",
            "venue",
            "volume",
            "issue",
            "pages",
            "doi",
            "url",
            "abstract",
            "authors",
            "teams",
            "team_ids",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_by", "created_at", "updated_at"]

    def get_created_by_name(self, obj) -> str:
        if obj.created_by and obj.created_by.status == AccountStatus.APPROVED:
            return obj.created_by.get_full_name() or obj.created_by.email
        return ""

    def validate_doi(self, value):
        if value is None:
            return None
        cleaned = clean_doi(value)
        # Empty DOI must be stored as NULL so unique constraint ignores missing DOIs
        if not cleaned:
            return None
        qs = Publication.objects.filter(doi__iexact=cleaned)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Une publication avec ce DOI existe déjà.")
        return cleaned

    def validate_authors(self, value):
        if not value:
            return value
        seen_orders = set()
        normalized = []
        for idx, author in enumerate(value, start=1):
            order = author.get("order") or idx
            if order < 1:
                raise serializers.ValidationError("L'ordre d'un auteur doit être >= 1.")
            if order in seen_orders:
                raise serializers.ValidationError("Deux auteurs ne peuvent pas avoir le même ordre.")
            seen_orders.add(order)
            author["order"] = order
            normalized.append(author)
        return normalized

    def _collect_teams_from_authors(self, authors_data):
        """Returns set of Team objects for all linked approved lab-member authors."""
        teams = set()
        for author in authors_data:
            member = author.get("member")
            if not member or member.status != AccountStatus.APPROVED:
                continue
            for membership in member.team_memberships.filter(is_active=True).select_related("team"):
                teams.add(membership.team)
            for led_team in member.led_teams.all():
                teams.add(led_team)
        return teams

    @transaction.atomic
    def create(self, validated_data):
        authors_data = validated_data.pop("authors", [])
        team_ids = validated_data.pop("team_ids", None)
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            validated_data["created_by"] = request.user

        pub = Publication.objects.create(**validated_data)

        for idx, author in enumerate(authors_data, start=1):
            PublicationAuthor.objects.create(
                publication=pub,
                member=author.get("member"),
                author_name=author["author_name"],
                order=author.get("order", idx),
            )

        # Snapshot teams at creation time so old publications don't move when members switch teams
        teams = self._collect_teams_from_authors(authors_data)
        if team_ids is not None and request and request.user.can_manage_site:
            explicit_teams = Team.objects.filter(id__in=team_ids)
            pub.teams.set(explicit_teams)
        elif teams:
            pub.teams.set(teams)
        elif request and request.user.is_authenticated:
            # Fallback to creator's current teams if no linked authors had teams
            creator_teams = self._collect_teams_from_authors([{"member": request.user}])
            if creator_teams:
                pub.teams.set(creator_teams)

        return pub

    @transaction.atomic
    def update(self, instance, validated_data):
        authors_data = validated_data.pop("authors", None)
        team_ids = validated_data.pop("team_ids", None)
        request = self.context.get("request")

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if authors_data is not None:
            instance.authors.all().delete()
            for idx, author in enumerate(authors_data, start=1):
                PublicationAuthor.objects.create(
                    publication=instance,
                    member=author.get("member"),
                    author_name=author["author_name"],
                    order=author.get("order", idx),
                )

        # Only directors/admins can manually override the historical teams snapshot
        if team_ids is not None and request and request.user.can_manage_site:
            instance.teams.set(Team.objects.filter(id__in=team_ids))

        return instance


class DOIImportSerializer(serializers.Serializer):
    doi = serializers.CharField(max_length=300)

    def validate_doi(self, value):
        cleaned = clean_doi(value)
        if not cleaned:
            raise serializers.ValidationError("Veuillez fournir un DOI valide.")
        return cleaned
