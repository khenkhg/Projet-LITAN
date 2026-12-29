from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers
from apps.accounts.models import AccountStatus
from apps.accounts.validators import validate_image_upload
from .models import News


def generate_unique_news_slug(title: str, exclude_pk=None) -> str:
    """Build a unique slug (<= 200 chars) from a news title."""
    max_len = News._meta.get_field("slug").max_length
    base = slugify(title) or "actualite"
    base = base[:max_len]
    slug = base
    counter = 2
    qs = News.objects.all()
    if exclude_pk is not None:
        qs = qs.exclude(pk=exclude_pk)
    while qs.filter(slug=slug).exists():
        suffix = f"-{counter}"
        slug = f"{base[: max_len - len(suffix)]}{suffix}"
        counter += 1
    return slug


class NewsSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    team_name = serializers.SerializerMethodField()
    team_slug = serializers.SerializerMethodField()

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
            "team",
            "team_name",
            "team_slug",
            "published_at",
            "is_published",
            "created_at",
        ]
        read_only_fields = ["id", "author", "author_name", "team_name", "team_slug", "created_at"]
        extra_kwargs = {
            "slug": {"required": False, "allow_blank": True},
            "published_at": {"required": False},
        }

    def get_author_name(self, obj):
        author = obj.author
        if not author or author.status != AccountStatus.APPROVED:
            return None
        return author.get_full_name() or ""

    def get_team_name(self, obj):
        return obj.team.name if obj.team else None

    def get_team_slug(self, obj):
        return obj.team.slug if obj.team else None

    def validate_image(self, value):
        return validate_image_upload(value)

    def create(self, validated_data):
        raw_slug = (validated_data.get("slug") or "").strip()
        if not raw_slug:
            validated_data["slug"] = generate_unique_news_slug(validated_data.get("title", ""))
        else:
            validated_data["slug"] = generate_unique_news_slug(raw_slug)

        if "published_at" not in validated_data or validated_data["published_at"] is None:
            validated_data["published_at"] = timezone.now()

        return super().create(validated_data)

    def update(self, instance, validated_data):
        # Never auto-change an existing slug when the title is edited.
        raw_slug = validated_data.pop("slug", None)
        if raw_slug is not None and raw_slug.strip() and raw_slug.strip() != instance.slug:
            validated_data["slug"] = generate_unique_news_slug(
                raw_slug.strip(), exclude_pk=instance.pk
            )

        was_draft = not instance.is_published
        will_publish = validated_data.get("is_published", instance.is_published)
        if was_draft and will_publish and "published_at" not in validated_data:
            validated_data["published_at"] = timezone.now()

        return super().update(instance, validated_data)
