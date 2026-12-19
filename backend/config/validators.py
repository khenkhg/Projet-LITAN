"""Shared upload validators enforcing file type and size limits."""

from pathlib import Path
from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}


def validate_image_upload(file_obj):
    """
    Validates uploaded images by extension, size, and actual decoded format
    (rejects SVGs, renamed scripts, or oversized files).
    """
    if not file_obj:
        return file_obj

    ext = Path(getattr(file_obj, "name", "")).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError(
            "Format d'image non pris en charge. Formats autorisés : JPG, PNG, WEBP, GIF."
        )

    max_mb = getattr(settings, "MAX_UPLOAD_IMAGE_MB", 5)
    max_bytes = max_mb * 1024 * 1024
    if file_obj.size > max_bytes:
        raise ValidationError(f"L'image dépasse la taille maximale autorisée ({max_mb} Mo).")

    try:
        file_obj.seek(0)
        with Image.open(file_obj) as img:
            if img.format not in ALLOWED_IMAGE_FORMATS:
                raise ValidationError("Contenu d'image invalide.")
            img.verify()
        file_obj.seek(0)
    except (UnidentifiedImageError, OSError):
        raise ValidationError("Le fichier téléversé n'est pas une image valide.")

    return file_obj
