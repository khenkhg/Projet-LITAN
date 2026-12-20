---
name: publications_fix
description: Fixed PublicationViewSet and related views to remove references to non-existent is_published field on Publication model
metadata:
  type: project
---

Fixed the `FieldError: Cannot resolve keyword 'is_published' into field` error in publications/views.py. The Publication model has no `is_published` field — this field exists on PublicationAuthor (the through model) but not on Publication itself. Changes made:

1. `PublicationViewSet.queryset`: Changed from `Publication.objects.filter(is_published=True)` to `Publication.objects.all()`
2. `BibtexListExportView.get()`: Changed from `Publication.objects.filter(is_published=True)` to `Publication.objects.all()`
3. `DOIImportView.post()`: Removed `"is_published": True` from the `get_or_create` defaults dict

Now Django system check passes (unrelated Pillow warnings remain).