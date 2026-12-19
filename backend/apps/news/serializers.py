from django.utils.text import slugify
from rest_framework import serializers
from config.validators import validate_image_upload
from apps.accounts.models import AccountStatus
from apps.teams.models import Team
from .models import News


def generate_unique_news_slug(title: str, exclude_pk=None) -> str:
    base = slugify(title)[:180] or "actualite"
    slug = base
    counter = 2
    qs = News.objects.all()
    if exclude_pk:
        qs = qs.exclude(pk=exclude_pk)
    while qs.filter(slug=slug).exists():
        slug = f"{base}-{counter}"
        counter += 1
    return slug


class NewsSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    team_name = serializers.CharField(source="team.name", read_only=True, default="")
    team_slug = serializers.CharField(source="team.slug", read_only=True, default="")
    team_id = serializers.PrimaryKeyRelatedField(
        queryset=Team.objects.all(),
        source="team",
        required=False,
        allow_null=True,
    )

    class Meta:
        model = News
        fields = [
            "id",
            "title",
            "slug",
            "summary",
            "content",
            "image",
            "author",
            "author_name",
            "team_id",
            "team_name",
            "team_slug",
            "published_at",
            "is_published",
            "created_at",
        ]
        read_only_fields = ["author", "created_at"]
        extra_kwargs = {
            "slug": {"required": False, "allow_blank": True},
        }

    def get_author_name(self, obj) -> str:
        if obj.author and obj.author.status == AccountStatus.APPROVED:
            return obj.author.get_full_name() or obj.author.email
        return ""

    def validate_image(self, value):
        return validate_image_upload(value)

    def validate_team_id(self, team):
        request = self.context.get("request")
        user = request.user if request else None
        if user and user.can_manage_site:
            return team
        # Team leaders may only attach news to a team they actually lead
        if team is None:
            raise serializers.ValidationError(
                "Seule la direction peut publier une actualité globale du laboratoire."
            )
        if not user or team.leader_id != user.id:
            raise serializers.ValidationError(
                "Vous ne pouvez publier des actualités que pour votre propre équipe."
            )
        return team

    def create(self, validated_data):
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            validated_data["author"] = request.user
        slug = (validated_data.get("slug") or "").strip()
        if not slug:
            validated_data["slug"] = generate_unique_news_slug(validated_data["title"])
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if "slug" in validated_data and not (validated_data["slug"] or "").strip():
            validated_data["slug"] = generate_unique_news_slug(
                validated_data.get("title", instance.title), exclude_pk=instance.pk
            )
        return super().update(instance, validated_data)
