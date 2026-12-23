"""
Reusable upload validators enforcing settings.MAX_UPLOAD_IMAGE_MB and
settings.MAX_UPLOAD_FILE_MB without requiring model migrations.
"""

import os
from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
ALLOWED_FILE_EXTENSIONS = {".pdf", ".doc", ".docx", ".odt", ".txt", ".csv", ".bib"}


def validate_image_upload(value):
    """Validate image file size, extension, and actual image content via Pillow."""
    if not value:
        return value

    max_bytes = getattr(settings, "MAX_UPLOAD_IMAGE_MB", 5) * 1024 * 1024
    if value.size > max_bytes:
        raise ValidationError(
            f"La taille de l'image ne doit pas dépasser {settings.MAX_UPLOAD_IMAGE_MB} Mo."
        )

    ext = os.path.splitext(value.name or "")[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_IMAGE_EXTENSIONS))
        raise ValidationError(
            f"Format d'image non autorisé ({ext or 'inconnu'}). Formats acceptés : {allowed}."
        )

    try:
        pos = value.tell() if hasattr(value, "tell") else None
        img = Image.open(value)
        img_format = img.format
        img.verify()
        if pos is not None:
            value.seek(pos)
        else:
            value.seek(0)
    except (UnidentifiedImageError, OSError, ValueError):
        raise ValidationError("Le fichier téléversé n'est pas une image valide.")

    if img_format not in ALLOWED_IMAGE_FORMATS:
        raise ValidationError(
            f"Format réel d'image non autorisé ({img_format})."
        )

    return value


def validate_file_upload(value):
    """Validate generic document upload size and extension."""
    if not value:
        return value

    max_bytes = getattr(settings, "MAX_UPLOAD_FILE_MB", 20) * 1024 * 1024
    if value.size > max_bytes:
        raise ValidationError(
            f"La taille du fichier ne doit pas dépasser {settings.MAX_UPLOAD_FILE_MB} Mo."
        )

    ext = os.path.splitext(value.name or "")[1].lower()
    if ext not in ALLOWED_FILE_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_FILE_EXTENSIONS))
        raise ValidationError(
            f"Type de fichier non autorisé ({ext or 'inconnu'}). Types acceptés : {allowed}."
        )

    return value
