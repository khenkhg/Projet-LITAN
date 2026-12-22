"""
Automatic French academic CV generation as PDF (WeasyPrint).
Strictly enforces Algerian Law 18-07 per-field visibility by reusing
MemberProfileSerializer and filtering MemberWork rows by viewer tier.
"""

import base64
import mimetypes
from pathlib import Path

from django.conf import settings
from django.template.loader import render_to_string
from django.utils import timezone
from weasyprint import HTML

from apps.lab_settings.models import LabSettings
from apps.publications.models import Publication
from apps.works.models import MemberWork, WorkCategory
from .models import VisibilityLevel
from .serializers import MemberProfileSerializer, _get_viewer_tier


def _safe_photo_data_uri(profile) -> str | None:
    """
    Encode the member's local photo as a base64 data URI only if its resolved
    path lies strictly inside MEDIA_ROOT (prevents arbitrary local file reads).
    """
    if not profile.photo:
        return None
    try:
        media_root = Path(settings.MEDIA_ROOT).resolve()
        photo_path = Path(profile.photo.path).resolve()
        photo_path.relative_to(media_root)
        if not photo_path.is_file():
            return None
        mime, _ = mimetypes.guess_type(str(photo_path))
        if mime not in ("image/jpeg", "image/png", "image/webp"):
            return None
        encoded = base64.b64encode(photo_path.read_bytes()).decode("ascii")
        return f"data:{mime};base64,{encoded}"
    except (ValueError, OSError):
        return None


def _visible_works_for_tier(user, tier: str):
    qs = MemberWork.objects.filter(member=user, include_in_cv=True).order_by("order", "-start_date")
    if tier == "owner_or_admin":
        return qs
    if tier == "member":
        return qs.filter(visibility__in=[VisibilityLevel.PUBLIC, VisibilityLevel.INTERNAL])
    return qs.filter(visibility=VisibilityLevel.PUBLIC)


def build_cv_context(profile, request) -> dict:
    """Build the visibility-filtered French template context for a member CV."""
    tier = _get_viewer_tier(request, profile.user_id)
    serialized = MemberProfileSerializer(profile, context={"request": request}).data
    user = profile.user

    photo_data_uri = _safe_photo_data_uri(profile) if "photo" in serialized else None

    lab = LabSettings.objects.first()
    lab_name = lab.name if lab and lab.name else "Laboratoire LITAN"

    publications = (
        Publication.objects.filter(authors__member=user)
        .prefetch_related("authors")
        .distinct()
        .order_by("-year", "title")
    )
    pub_items = [
        {
            "title": pub.title,
            "type_label": pub.get_publication_type_display(),
            "year": pub.year,
            "venue": pub.venue,
            "doi": pub.doi,
            "authors": ", ".join(a.author_name for a in pub.authors.all()),
        }
        for pub in publications
    ]

    works_qs = _visible_works_for_tier(user, tier)
    works_by_category = [
        ("Projets de recherche", works_qs.filter(category=WorkCategory.PROJECT)),
        ("Stages encadrés", works_qs.filter(category=WorkCategory.INTERNSHIP)),
        ("Encadrements (thèses, PFE)", works_qs.filter(category=WorkCategory.SUPERVISION)),
    ]
    works_sections = [(label, list(items)) for label, items in works_by_category if items.exists()]

    member_type_label = user.get_member_type_display() if user.member_type else ""

    return {
        "lab_name": lab_name,
        "full_name": user.get_full_name() or "",
        "member_type_label": member_type_label,
        "photo_data_uri": photo_data_uri,
        "teams": serialized.get("teams", []),
        "bio": serialized.get("bio", ""),
        "research_domains": serialized.get("research_domains", ""),
        "contact_email": serialized.get("contact_email", ""),
        "phone": serialized.get("phone", ""),
        "office_location": serialized.get("office_location", ""),
        "orcid_id": serialized.get("orcid_id", ""),
        "google_scholar_url": serialized.get("google_scholar_url", ""),
        "researchgate_url": serialized.get("researchgate_url", ""),
        "linkedin_url": serialized.get("linkedin_url", ""),
        "website_url": serialized.get("website_url", ""),
        "publications": pub_items,
        "works_sections": works_sections,
        "generated_at": timezone.localdate(),
    }


def _block_external_url_fetcher(url: str, *args, **kwargs):
    """Deny any external or file:// fetch during WeasyPrint rendering."""
    raise ValueError("Les ressources externes sont désactivées lors de la génération du CV.")


def render_cv_pdf(profile, request) -> bytes:
    """Render the member's visibility-filtered French CV as PDF bytes."""
    context = build_cv_context(profile, request)
    html_string = render_to_string("accounts/cv_fr.html", context)
    return HTML(string=html_string, url_fetcher=_block_external_url_fetcher).write_pdf()
