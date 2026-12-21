# LITAN Website — Relay Progress Log (`docs/PROGRESS.md`)

**Branch:** `Dina` (Turn 5 of 6)
**Current status:** Batch 1 & Batch 2 COMPLETE & committed. Ready to start **Batch 3**.

---

## 1. Done

### Batch 1 — Security & Privacy
- `backend/config/settings.py`: Changed DRF `DEFAULT_PERMISSION_CLASSES` from `IsAuthenticated` to `apps.accounts.permissions.IsApprovedMember`.
- `backend/apps/accounts/permissions.py`: Added `is_director_or_admin`, `is_approved_user`, and object-level `IsOwnerOrDirectorOrAdmin` (reusing existing `IsApprovedMember` and `IsDirectorOrAdmin`).
- `backend/apps/accounts/validators.py` *(new)*: Added `validate_image_upload` (size vs `MAX_UPLOAD_IMAGE_MB`, allowlist `.jpg/.jpeg/.png/.webp`, Pillow verify) and `validate_file_upload` (size vs `MAX_UPLOAD_FILE_MB`, allowlist doc extensions).
- `backend/apps/accounts/serializers.py`: `PublicUserSerializer`, `AdminUserSerializer`, and Law 18-07 per-field visibility filtering on `MemberProfileSerializer` + `validate_photo`.
- `backend/apps/accounts/views.py`: Restricted `UserViewSet` & `MemberProfileViewSet`; protected `PendingAccountsView`, `ApproveAccountView`, `RejectAccountView` with `IsDirectorOrAdmin`; fixed read-only `user.is_approved` `AttributeError` (now updates `status`, `approved_by`, `approved_at`) + self-rejection guard.
- `backend/apps/works/views.py`: Visibility-filtered reads (`APPROVED` members only) + `IsApprovedMember` / `IsOwnerOrDirectorOrAdmin` writes.
- `backend/apps/offers/views.py`: Added `IsOfferOwnerOrTeamLeaderOrDirector` + blocked non-leader/non-director self-validation.
- `backend/apps/publications/views.py`: Explicitly set `permission_classes = [IsApprovedMember]` on `DOIImportView`.
- `backend/apps/news/serializers.py`: Added `validate_image` using `validate_image_upload`.
- `backend/apps/accounts/tests/test_permissions_privacy.py` *(new)*: 21 tests for permissions, privacy, and upload validators.

### Batch 2 — Crashes & Wrong Behavior
- `backend/apps/works/serializers.py`: Aligned `MemberWorkSerializer` with real `MemberWork` model fields (`id`, `member`, `category`, `title`, `description`, `role`, `status`, `start_date`, `end_date`, `institution_or_partner`, `include_in_cv`, `visibility`, `order`).
- `backend/apps/publications/urls.py`: Moved `bibtex/`, `doi-import/`, and `<int:pk>/bibtex/` **before** `include(router.urls)` so DRF no longer swallows them as `<pk>` (404).
- `backend/apps/publications/views.py`: Replaced broken `Publication.PublicationType` with imported `PublicationType`; made `BibtexExportView` & `BibtexListExportView` `AllowAny`; implemented `format_publication_bibtex` generating valid BibTeX with braces, safe citation keys, escaped values, proper venue fields, and optional `?download=1` `.bib` attachment.
- `backend/apps/offers/views.py`: Filtered `OfferViewSet.get_queryset()` so visitors, pending, and rejected users see **only** `VALIDATED` offers with `deadline >= today` (ignoring `?status=` bypass attempts). Approved members also see their own offers; team leaders see their team's offers; directors/admins see all.
- `backend/apps/teams/views.py`: Made `TeamSlugRedirectView` `AllowAny`, resolving old slugs via `TeamSlugRedirect` (falling back to current `Team.slug`) and returning HTTP 200 JSON `{old_slug, slug, name, redirected}`.
- Removed empty tracked file `docker-compose` at repo root.
- Added tests:
  - `backend/apps/works/tests/test_works_api.py` (2 tests: visibility + CRUD with real fields)
  - `backend/apps/publications/tests/test_publications_api.py` (4 tests: URL ordering, valid BibTeX, download mode, empty list)
  - `backend/apps/offers/tests/test_offers_api.py` (4 tests: visitor/pending/owner/leader/director filtering + query bypass)
  - `backend/apps/teams/tests/test_teams_api.py` (3 tests: redirect model, current slug, 404)

---

## 2. Extra Fixes (beyond original work list)
- **CRITICAL — `backend/apps/publications/serializers.py`**: Removed `depth = 1` and set `created_by = PrimaryKeyRelatedField(read_only=True)` (previously leaked full `User` model including `password` hash and `email` to visitors).
- **`backend/apps/teams/urls.py`**: Moved `slug/<slug:old_slug>/` before `include(router.urls)` to prevent future route shadowing.
- **`backend/apps/offers/views.py`**: Self-validation guard + hiding unvalidated offers with `404` on detail views for non-owners.
- **`backend/apps/accounts/views.py`**: Self-rejection safeguard (400) in `RejectAccountView`.
- **`backend/apps/publications/views.py`**: Added `?download=1` support on BibTeX endpoints for direct `.bib` file download.

---

## 3. Tests & Build
- **Backend tests** (`docker compose exec -T backend pytest --reuse-db`): **44 passed, 0 failed** (8 warnings).
- **Frontend build** (`docker compose build frontend`): **SUCCESS** (`projet-litan-frontend Built`).

---

## 4. Not Done Yet
- **Batch 3 — Frontend/backend alignment:** `MembersPage`/`useMembers`, `useTeams` (leader object), `PublicationsPage`/`usePublications` (authors/teams), `LabSettingsView` contact fields, `LaboratoryPage`, `HomePage` + `/actualites` route, `ContactPage`, `useOffers`/`useEquipment` TS fixes, i18n keys.
- **Batch 4 — Missing essentials:** Profile editing + visibility UI, publication CRUD/filters/nested authors & teams, real Crossref DOI import, offer validation workflow, WeasyPrint French CV PDF, equipment photos & detail page, internal useful links.
- **Batch 5 — Oversight, accessibility, docs, demo data:** Director approval UI, a11y/mobile pass, `README.md`, `seed_demo_data` command, final report.

---

## 5. Known Bugs / Decisions (for "note de choix")
- **Upload validators in serializers (not models):** Enforces rules on every API upload without generating DB migrations.
- **Disallowed profile fields omitted (not `null`):** Strict Law 18-07 compliance.
- **Pending/rejected authenticated users treated as visitors:** Never receive `internal` data.
- **`TeamSlugRedirectView` returns HTTP 200 JSON:** Matches docstring contract so the React SPA reads `{slug, redirected}` and navigates cleanly without Axios chasing a 302.
- **`BibtexListExportView` empty returns 200 `{"bibtex": ""}`:** Cleaner than 404 for bulk exports.
- **Known issue (not changed yet):** `settings.py` has `SOCIALACCOUNT_LOGIN_ON_GET = True` (consider POST + CSRF form before production).
- **Existing `test_litan` DB:** Run pytest with `--reuse-db`.
