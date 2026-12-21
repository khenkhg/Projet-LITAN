# LITAN Website — Relay Progress Log (`docs/PROGRESS.md`)

**Branch:** `Dina` (Turn 5 of 6)
**Current status:** Batch 1 COMPLETE & committed. Ready to start **Batch 2**.

---

## 1. Done

### Batch 1 — Security & Privacy
- `backend/config/settings.py`: Changed DRF `DEFAULT_PERMISSION_CLASSES` from `IsAuthenticated` to `apps.accounts.permissions.IsApprovedMember`.
- `backend/apps/accounts/permissions.py`: Added `is_director_or_admin`, `is_approved_user`, and object-level `IsOwnerOrDirectorOrAdmin` (reusing existing `IsApprovedMember` and `IsDirectorOrAdmin`).
- `backend/apps/accounts/validators.py` *(new)*: Added `validate_image_upload` (size vs `MAX_UPLOAD_IMAGE_MB`, allowlist extensions `.jpg/.jpeg/.png/.webp`, real content check via Pillow) and `validate_file_upload` (size vs `MAX_UPLOAD_FILE_MB`, allowlist document extensions).
- `backend/apps/accounts/serializers.py`:
  - Added `PublicUserSerializer` (exposes only `id`, `first_name`, `last_name`, `full_name`, `member_type`; never `email`, `status`, `is_approved`, `is_director`, `is_site_admin`).
  - Added `AdminUserSerializer` for director/admin-only endpoints.
  - Replaced `fields = "__all__"` on `MemberProfileSerializer` with explicit fields, Law 18-07 per-field visibility filtering (`visitor`/pending/rejected → `public` only; approved member → `public` + `internal`; owner/director/admin → all + `*_visibility` flags), and `validate_photo` upload validation.
- `backend/apps/accounts/views.py`:
  - Restricted `UserViewSet` to `APPROVED` users with `PublicUserSerializer`.
  - Restricted `MemberProfileViewSet` (`list`/`retrieve` = `AllowAny`, filtered by visibility; `update`/`partial_update` = `IsApprovedMember` + `IsOwnerOrDirectorOrAdmin`; `create`/`destroy` = `IsDirectorOrAdmin`).
  - Protected `PendingAccountsView`, `ApproveAccountView`, `RejectAccountView` with `IsDirectorOrAdmin`.
  - Fixed `AttributeError` where `ApproveAccountView` / `RejectAccountView` assigned read-only `@property` `user.is_approved`; now sets `status`, `approved_by`, and `approved_at`. Added self-rejection guard (400).
- `backend/apps/works/views.py`: Applied `AllowAny` read (filtered to `APPROVED` members and visibility tier), `IsApprovedMember` create, and `IsOwnerOrDirectorOrAdmin` update/delete.
- `backend/apps/offers/views.py`: Added `IsOfferOwnerOrTeamLeaderOrDirector`, restricted writes to approved members/owners/team leaders/directors, and blocked regular members from self-validating offers (`status="validated"` downgraded to `pending_review`).
- `backend/apps/publications/views.py`: Explicitly set `permission_classes = [IsApprovedMember]` on `DOIImportView`.
- `backend/apps/news/serializers.py`: Added `validate_image` using `validate_image_upload`.
- `backend/apps/accounts/tests/test_permissions_privacy.py` *(new)*: 21 tests covering visitor, pending, rejected, approved member, owner, director, Law 18-07 visibility, object-level permissions, publication leak check, and upload validation.

---

## 2. Extra Fixes (beyond original work list)
- **CRITICAL — `backend/apps/publications/serializers.py`**: Removed `depth = 1` on `PublicationSerializer` and replaced `created_by` with `PrimaryKeyRelatedField(read_only=True)`. Previously, `depth = 1` serialized the full `User` model (including `password` hash, `email`, `is_superuser`, `is_staff`, etc.) to anonymous visitors.
- **Self-rejection safeguard** in `RejectAccountView`: Directors/admins receive 400 if they try to reject their own account.
- **Offer self-validation safeguard** in `OfferViewSet`: Non-leaders/non-directors cannot force `status="validated"` on create or update.

---

## 3. Tests & Build
- **Backend tests** (`docker compose exec -T backend pytest --reuse-db`): **31 passed, 0 failed** (8 warnings).
  - 10 existing tests in `apps/accounts/tests/test_auth.py`
  - 21 new tests in `apps/accounts/tests/test_permissions_privacy.py`
- **Frontend build** (`docker compose build frontend`): **SUCCESS** (`projet-litan-frontend Built`).
- *Note:* `MemberWorkViewSet` GET/200 tests are deferred to Batch 2 because `MemberWorkSerializer` currently crashes with mismatched model fields (`date`, `type`, `created_at`, `updated_at`).

---

## 4. Not Done Yet
- **Batch 2 — Crashes & wrong behavior:** `MemberWorkSerializer`, `publications/urls.py` (& `teams/urls.py`) route order, BibTeX export (`PublicationType` + valid braces + `AllowAny`), `OfferViewSet` public `VALIDATED` & unexpired filter, `TeamSlugRedirectView` (`TeamSlugRedirect` + `AllowAny`), delete empty root `docker-compose` file.
- **Batch 3 — Frontend/backend alignment:** `MembersPage`/`useMembers`, `useTeams`, `PublicationsPage`/`usePublications`, `LabSettingsView` contact fields, `LaboratoryPage`, `HomePage` + `/actualites` route, `ContactPage`, `useOffers`/`useEquipment` TS fixes, i18n keys.
- **Batch 4 — Missing essentials:** Profile editing + visibility UI, publication CRUD/filters/nested authors & teams, real Crossref DOI import, offer validation workflow, WeasyPrint French CV PDF, equipment photos & detail page, internal useful links.
- **Batch 5 — Oversight, accessibility, docs, demo data:** Director approval UI, a11y/mobile pass, `README.md`, `seed_demo_data` command, final report.

---

## 5. Known Bugs / Decisions (for "note de choix")
- **Upload validators in serializers (not models):** Placing `validate_image_upload` / `validate_file_upload` in serializers enforces type/size/content rules on every API upload without generating DB migrations.
- **Disallowed profile fields are omitted (not set to `null`):** Strict interpretation of Law 18-07 — non-authorized callers cannot even infer whether a hidden field is populated.
- **Pending/rejected authenticated users treated as visitors:** Holding an unapproved session never grants `internal` visibility on profiles, works, or links.
- **Known issue (not changed yet):** `settings.py` has `SOCIALACCOUNT_LOGIN_ON_GET = True` (convenient for simple `<a href>` OAuth link, consider POST + CSRF form before production deployment).
- **Existing `test_litan` DB:** Bare `pytest` waits on stdin; run with `pytest --reuse-db`.
