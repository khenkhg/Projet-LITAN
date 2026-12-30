
# LITAN Website — Relay Progress Log (`docs/PROGRESS.md`)

**Branch:** `Sarah` (Turn 6 of 6)
**Current status:** Batch 1–5 & 6.1–6.7 (Member works on `/mon-profil`, Team page editor & `/equipes/:slug`, News publishing, Individual member page `/membres/:slug`, Useful links, Equipment & photos, Lab settings on `/laboratoire` & `/contact`) COMPLETE. All planned Phase 1 ("essentiel") code items are complete pending final team confirmations & manual browser QA.

---

## 1. Done

### Batch 1 — Security & Privacy
- `backend/config/settings.py`: Default DRF permission changed to `apps.accounts.permissions.IsApprovedMember`.
- `backend/apps/accounts/permissions.py`: Added `is_director_or_admin`, `is_approved_user`, `IsOwnerOrDirectorOrAdmin`.
- `backend/apps/accounts/validators.py` *(new)*: `validate_image_upload` & `validate_file_upload`.
- `backend/apps/accounts/serializers.py`: `PublicUserSerializer`, `AdminUserSerializer`, Law 18-07 per-field visibility filtering on `MemberProfileSerializer`, `validate_photo`.
- `backend/apps/accounts/views.py`: Restricted `UserViewSet` & `MemberProfileViewSet`; protected `Pending`/`Approve`/`RejectAccountView` with `IsDirectorOrAdmin`; fixed read-only `user.is_approved` `AttributeError` (now sets `status`, `approved_by`, `approved_at`) + self-rejection guard.
- `backend/apps/works/views.py`: Visibility-filtered reads (`APPROVED` only) + owner/director writes.
- `backend/apps/offers/views.py`: `IsOfferOwnerOrTeamLeaderOrDirector` + self-validation guard.
- `backend/apps/publications/views.py`: Explicit `IsApprovedMember` on `DOIImportView`.
- `backend/apps/news/serializers.py`: Added `validate_image`.
- `backend/apps/accounts/tests/test_permissions_privacy.py` *(new)*: 21 tests.

### Batch 2 — Crashes & Wrong Behavior
- `backend/apps/works/serializers.py`: Aligned `MemberWorkSerializer` with real model fields.
- `backend/apps/publications/urls.py` & `backend/apps/teams/urls.py`: Moved custom paths before `include(router.urls)`.
- `backend/apps/publications/views.py`: Fixed `PublicationType` import, `AllowAny` BibTeX export, valid BibTeX formatting + `?download=1`.
- `backend/apps/offers/views.py`: Public/pending/rejected viewers only see `VALIDATED` offers with `deadline >= today`.
- `backend/apps/teams/views.py`: `TeamSlugRedirectView` is now `AllowAny` and resolves via `TeamSlugRedirect` (HTTP 200 JSON).
- Deleted empty root `docker-compose` file.
- Added 13 tests across `works`, `publications`, `offers`, `teams`.

### Batch 3 — Frontend / Backend Alignment & i18n
- **Backend serializer alignment:**
  - `backend/apps/lab_settings/views.py`: Now returns `contact_email`, `contact_phone`, `address`, `map_embed_url` alongside `name` and `presentation`.
  - `backend/apps/teams/serializers.py`: `leader` serialized as safe public object `{id, first_name, last_name, full_name, slug}` (never `email`; `null` if leader is not `APPROVED`).
  - `backend/apps/accounts/serializers.py`: Added read-only `teams` summary list on `MemberProfileSerializer`.
  - `backend/apps/publications/serializers.py` & `views.py`: Added nested read-only `authors` (with safe public `member` summary, `null` if unapproved) and `team_details`, with `prefetch_related`.
  - `backend/apps/offers/serializers.py`: Added read-only `supervisor_name` (only for `APPROVED` users) and `team_name`.
- **Frontend hooks & pages:**
  - New hooks: `useNews.ts`, `useLabSettings.ts`.
  - Aligned hooks: `useMembers.ts` (now fetches `/auth/profiles/`), `useTeams.ts` (`leader` object), `usePublications.ts` (`authors`, `team_details`), `useOffers.ts` (`supervisor: number | null`, `supervisor_name`, `team_name`, fixed `updateOffer` TS signature), `useEquipment.ts` (fixed `specifications` type & `updateEquipment` TS signature).
  - Updated pages: `HomePage.tsx` (fetches latest 3 news & 5 publications, uses `<Link>`), `NewsPage.tsx` *(new)* + `/actualites` route in `App.tsx`, `LaboratoryPage.tsx` (fetches `/lab-settings/`), `ContactPage.tsx` (fetches `/lab-settings/`), `MembersPage.tsx` (uses `MemberProfile`, gracefully omits hidden fields), `TeamsPage.tsx` (shows leader, axes), `PublicationsPage.tsx` (shows authors, teams, translated type, BibTeX download links), `OffersPage.tsx` (translated type, `mailto:` contact link), `EquipmentPage.tsx` (renders specifications dict).
  - Updated layout & i18n: `Header.tsx`, `Footer.tsx` (dynamic lab name/address/email), `locales/fr/translation.json` & `locales/en/translation.json` (added missing keys, no hard-coded text).
  - Final Batch 3 cleanup: `useUsefulLinks.ts` aligned with real serializer fields (`category`, `description`, `order`, removed bogus `created_at`, changed `retry: true` → `retry: 1`), `LinksPage.tsx` (removed duplicate error block, added loading/error guards, rendered `category` & `is_internal` badge), `Header.tsx` (added `/actualites` to `NAV_ITEMS`, `whitespace-nowrap`, and mobile FR/EN language switcher).
- Added 4 tests: `lab_settings/tests/test_lab_settings.py`, `teams` safe leader/unapproved leader tests, `publications` authors/teams test.
- Verified all 9 public API endpoints return HTTP 200 JSON (`/api/lab-settings/`, `/api/teams/`, `/api/auth/profiles/`, `/api/news/`, `/api/publications/`, `/api/equipment/`, `/api/offers/`, `/api/useful-links/`, `/api/auth/me/`).

### Batch 4.1 — Profile Editing with Per-Field Visibility (Law 18-07)
- `frontend/src/hooks/useMembers.ts`: Added `VisibilityLevel`, visibility fields on `MemberProfile`, and `useMyProfile(userId)` (`GET` & `PATCH /auth/profiles/<id>/`).
- `frontend/src/pages/ProfileEditPage.tsx` *(new)*: Full member profile edit form with photo upload + per-field Law 18-07 visibility selectors (`public` / `internal` / `private`) for photo, bio, research domains, contact email, phone, office, and external links.
- `frontend/src/App.tsx`: Added `/mon-profil` route.
- `frontend/src/components/layout/Header.tsx`: Linked approved user's name / mobile menu entry to `/mon-profil`.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `profile.*` translation keys.
- `backend/apps/accounts/tests/test_permissions_privacy.py`: Added `test_owner_can_change_visibility_and_it_applies_immediately`.

### Batch 4.2 — Publications: Manual Add/Edit, Filters & Author/Team Linking
- `backend/apps/publications/serializers.py`: Added `PublicationAuthorWriteSerializer` + write-only `authors_data` on `PublicationSerializer`; atomic author replacement on update; auto-snapshot of linked authors' active teams on creation when `teams` is omitted; whitespace DOI normalized to `None`.
- `backend/apps/publications/views.py`: Converted `PublicationViewSet` to `ModelViewSet` with `CanEditPublication` (creator, linked member author, or director/admin); added `_filter_publications` supporting `?team=`, `?author=`, `?year=`, `?type=` on both list and BibTeX list export.
- `backend/apps/publications/tests/test_publications_api.py`: Added CRUD + permission + team-snapshot + filter + filtered-BibTeX tests (2 new test methods).
- `frontend/src/hooks/usePublications.ts`: Added `PublicationFilters`, `buildPublicationQuery`, and create/update/delete mutations.
- `frontend/src/pages/PublicationsPage.tsx`: Added filter bar (team, author, year, type, reset, filtered BibTeX export link) and manual add/edit/delete form for approved members (dynamic ordered authors linked to lab members + team checkboxes).
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added publication form/filter translation keys.

### Batch 4.3 — Real Crossref DOI Import
- `backend/apps/publications/crossref.py` *(new)*: ISO DOI normalization/validation (prevents SSRF/path traversal), Crossref API client (`requests`, 8s timeout, polite User-Agent), metadata mapping (title, type, year/date, venue, volume, issue, pages, url, JATS-stripped abstract, authors).
- `backend/apps/publications/views.py`: Updated `DOIImportView` to call `fetch_crossref_work`, skip duplicates case-insensitively, cap batches at 20 DOIs, match unique approved lab members by name, snapshot active teams, and return `created_publications`.
- `backend/apps/publications/tests/test_publications_api.py`: Added 2 mocked Crossref tests (import + team snapshot + duplicate skip, 404 + invalid DOI rejection).
- `frontend/src/hooks/usePublications.ts` & `frontend/src/pages/PublicationsPage.tsx`: Added `importDOIs` mutation and inline **Importer via DOI** form with per-DOI status feedback.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added DOI import translation keys.

### Batch 4.4 — Offer Validation Workflow
- `backend/apps/offers/views.py`: Blocked non-leaders from setting `REJECTED` or `VALIDATED` directly; recorded `validated_by` & `validated_at` on validation; added explicit `POST /api/offers/{id}/submit/`, `validate/`, and `reject/` actions (enforcing team leader of offer's team or director/admin).
- `backend/apps/offers/tests/test_offers_api.py`: Added `test_submit_validate_and_reject_workflow` covering visitor, pending, owner, other team's leader, owning team leader, and director.
- `frontend/src/hooks/useOffers.ts` & `frontend/src/pages/OffersPage.tsx`: Added `submitOffer`, `validateOffer`, `rejectOffer` mutations, invalidation on write, offer submission/edit form (draft or submit for review), status & expired badges, and validate/reject buttons for team leaders and director/admin.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added offer workflow/status translation keys.

### Batch 4.5 — Automatic French CV PDF (WeasyPrint)
- `backend/apps/accounts/cv.py` *(new)*: `build_cv_context` & `render_cv_pdf` reusing `MemberProfileSerializer` + tier-filtered `MemberWork` (`include_in_cv=True`) for strict Law 18-07 compliance; embeds local photo safely via base64 `data:` URI (validated inside `MEDIA_ROOT`); blocks all external/file fetches in WeasyPrint via `_block_external_url_fetcher`.
- `backend/apps/accounts/templates/accounts/cv_fr.html` *(new)*: Printable A4 French CV template (header, teams, contact/links, bio, research domains, publications, projects/internships/supervisions).
- `backend/apps/accounts/views.py`: Added `GET /api/auth/profiles/<id>/cv/` (`AllowAny`, returns `application/pdf` attachment, 404 for pending/rejected).
- `backend/apps/accounts/tests/test_cv_pdf.py` *(new)*: 2 tests verifying real `%PDF-` output, 404 on pending profile, and Law 18-07 visibility across visitor/pending/member/owner.
- `backend/requirements.txt`: Pinned `pydyf==0.10.0` (fixes `WeasyPrint 62.3` crash with `pydyf 0.13.0`).
- `frontend/src/pages/MembersPage.tsx` & `ProfileEditPage.tsx`: Added **Télécharger le CV (PDF)** links.

### Batch 4.6 — Equipment Photos, Detail Page & Internal Useful Links
- `backend/apps/equipment/serializers.py`: Added `EquipmentPhotoSerializer` (using `validate_image_upload`) and exposed read-only nested `photos` on `EquipmentSerializer`.
- `backend/apps/equipment/views.py`: Added `prefetch_related("photos")` on `EquipmentViewSet.get_queryset()`.
- `backend/apps/equipment/admin.py`: Added `EquipmentPhotoAdminForm` enforcing `validate_image_upload` on uploads done through Django Admin (no model/migration changes).
- `backend/apps/useful_links/views.py`: Updated `UsefulLinkViewSet.get_queryset()` to return all links to approved members (`is_approved_user`) and only `is_internal=False` to visitors, pending, and rejected users.
- `backend/apps/equipment/tests/test_equipment_api.py` *(new)*: 2 tests verifying ordered `photos` in list/detail responses and upload validation (valid PNG, invalid extension, fake image content, oversized file, admin form).
- `backend/apps/useful_links/tests/test_useful_links_api.py` *(new)*: 1 test verifying internal links are hidden (and 404 on detail) for visitor/pending/rejected and visible to approved members.
- `frontend/src/hooks/useEquipment.ts`: Added `EquipmentPhoto` type, `photos` on `Equipment`, and `useEquipmentItem(id)`.
- `frontend/src/pages/EquipmentPage.tsx`: Displayed primary photo thumbnail, operational/unavailable badge, and link to `/equipements/:id`.
- `frontend/src/pages/EquipmentDetailPage.tsx` *(new)* & `frontend/src/App.tsx`: Added equipment detail page with photo gallery, description, category, location, status badge, specifications table, and booking placeholder.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `equipment.*` translation keys.

### Batch 5 — Director Approval UI, Accessibility/Mobile Pass, Demo Seed & Docs
- `frontend/src/hooks/useAdminAccounts.ts` *(new)* & `frontend/src/pages/DirectorAccountsPage.tsx` *(new)*: Director/admin UI (`/direction/comptes`) consuming `GET /api/auth/pending/`, `POST /api/auth/approve/<pk>/`, and `POST /api/auth/reject/<pk>/` with access guard, confirmation before rejection, and `role="status"`/`role="alert"` feedback.
- `frontend/src/App.tsx` & `frontend/src/components/layout/Header.tsx`: Added `/direction/comptes` route and link (shown only to approved directors/site admins) in desktop auth controls and mobile drawer; added active-state styling and `aria-pressed` on desktop and mobile FR/EN buttons; added `aria-hidden="true"` on decorative hourglass icon.
- `frontend/src/components/layout/AppShell.tsx`, `frontend/src/index.css`, `frontend/src/pages/MembersPage.tsx`, `frontend/src/pages/PendingApprovalPage.tsx`: Translated skip-to-content link, synced `<html lang>` with `i18n.language`, added `tabIndex={-1}` on `<main>`, added global `focus-visible` outline (`outline outline-2 outline-offset-2 outline-primary-600`), and marked decorative avatars/emojis `aria-hidden="true"`.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `nav.skipToContent`, `nav.directorAccounts`, and `director.*` translation keys.
- `backend/apps/accounts/management/commands/seed_demo_data.py` *(new)*: Idempotent management command (no migration) creating lab settings, 2 teams, 2 publications with authors, 2 equipment items with placeholder PNG photos, 2 news items, 3 offers (validated, pending review, expired), 3 useful links (2 public, 1 internal), and 3 test accounts (`membre.demo@estin.dz`, `responsable.demo@estin.dz`, `directeur.demo@estin.dz`); refuses `DEBUG=False` without `--force`.
- `backend/apps/accounts/tests/test_seed_demo_data.py` *(new)*: 2 tests checking `DEBUG=False` refusal and idempotent execution creating all expected records and 3 accounts.
- `README.md`: Removed unverified `Nâama` reference (kept only `LITAN` per `cahier_des_charges.pdf`), switched to `docker compose` v2, documented `seed_demo_data`, `pytest`, frontend build, and routes.

### Batch 6.1 — Member Works (`MemberWork`) on `/mon-profil`
- `backend/apps/works/views.py`: Prevented non-director/admin owners from reassigning `member` on PATCH/PUT via `perform_update`; added `?member=<id>` and `?mine=1` query filters applied after Law 18-07 visibility and `APPROVED`-member filtering (no model/migration changes).
- `backend/apps/works/serializers.py`: Added `validate()` rejecting `end_date < start_date` on create and partial update (comparing against stored dates).
- `backend/apps/works/tests/test_works_api.py`: Added 4 tests covering ownership reassignment block (PATCH/PUT/POST + director override), date order validation (create + partial PATCH), `?mine=1`/`?member=` filtering with pagination (22 works across 2 pages) and privacy, and permissions for visitor/pending/other member.
- `frontend/src/hooks/useWorks.ts` *(new)*: Typed `useMyWorks` hook fetching all pages of `/api/works/?mine=1` with create/update/delete mutations.
- `frontend/src/components/profile/MemberWorksSection.tsx` *(new)* & `frontend/src/pages/ProfileEditPage.tsx`: Added "Mes travaux" section on `/mon-profil` with category, title, status, visibility, include-in-CV, and optional fields (description, role, institution/partner, start/end dates, order), date validation, and delete confirmation.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `works.*` translation keys.

### Batch 6.2 — Team Page Editor, Detail Page (`/equipes/:slug`) & `?team=` Publications Filter
- `backend/apps/teams/views.py`: Converted `TeamViewSet` to `ModelViewSet` with `AllowAny` reads, `IsDirectorOrAdmin` create/delete, and `CanEditTeam` updates (`description` & `research_axes` for own team's approved leader; all fields for director/admin). Returns `403` if a non-director tries to change `name`, `slug`, `acronym`, or `leader`. Creates `TeamSlugRedirect` automatically when `slug` changes (cleaning up reverse redirect loops). Catches `ProtectedError` on delete (HTTP 400 when offers exist). Added `id` to `TeamSlugRedirectView` response.
- `backend/apps/teams/serializers.py`: Made `leader` writable by approved users only (still serialized safely without `email`, `null` if unapproved). Added read-only `members` containing only active memberships of `APPROVED` users, never exposing emails, and enforcing Law 18-07 visibility on `photo` & `research_domains` via `_get_viewer_tier`/`_can_see`. Added `validate_research_axes` and `validate_acronym` (returns HTTP 400 instead of HTTP 500 on duplicate/empty acronym; no model/migration changes).
- `backend/apps/teams/tests/test_teams_api.py`: Added 7 tests covering leader edit of description/axes, 403 on leader rename/acronym/leader/create/delete, 403 for visitor/pending/rejected/ordinary member/other team leader, director create/rename/redirect/delete, duplicate empty acronym HTTP 400, delete blocked by offers HTTP 400, and Law 18-07 member visibility (active & approved only, no email).
- `frontend/src/hooks/useTeams.ts`: Added `TeamMember`, `createTeam`/`updateTeam`/`deleteTeam` mutations, and `useTeamBySlug` (handles redirect resolution).
- `frontend/src/pages/TeamDetailPage.tsx` *(new)* & `frontend/src/App.tsx`: Added `/equipes/:slug` with automatic `<Navigate>` redirect for old slugs, summary, research axes, leader, active approved members, team publications + `/publications?team=<slug>` link, inline editor (leader: description & axes; director/admin: all fields), and confirmed delete button for director/admin.
- `frontend/src/pages/TeamsPage.tsx`: Linked cards to `/equipes/:slug` and added director/admin team creation form.
- `frontend/src/pages/PublicationsPage.tsx`: Read and sync `?team=` URL query parameter via `useSearchParams()`.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `teams.*` translation keys.

### Batch 6.3 — News Publishing for Team Leaders & Director
- `backend/apps/news/views.py`: Converted `NewsViewSet` to `ModelViewSet` with `AllowAny` reads and `CanManageNews` writes (director/admin manages all news including lab-wide; approved team leader manages only news for teams they lead). Blocks author tampering and team reassignment (`403`) for non-directors. Filters drafts out for visitors/pending/rejected/ordinary members/other team leaders, and supports `?published=1` so the home page never shows drafts.
- `backend/apps/news/serializers.py`: Made `author` read-only; added safe `author_name` (hidden for unapproved users, never exposes `email`), `team_name`, and `team_slug`; auto-generates unique slugs (<= 200 chars) on creation; preserves existing slug when editing a title; sets `published_at` automatically on create and when publishing a draft; keeps `validate_image_upload` validation.
- `backend/apps/news/tests/test_news_api.py` *(new)*: 6 tests covering leader CRUD + auto slug + slug preserved on title edit + auto `published_at`, `403` on lab-wide/other-team/team-move/author-tamper, `403` for visitor/pending/rejected/ordinary member/other leader, director CRUD on lab-wide news, draft privacy + `?published=1`, and image upload validation + unapproved author hiding.
- `frontend/src/hooks/useNews.ts`: Added `publishedOnly` option (`?published=1`) and `createNews`/`updateNews`/`deleteNews` mutations supporting `FormData` image uploads.
- `frontend/src/pages/HomePage.tsx`: Uses `useNews({ publishedOnly: true })` so drafts never appear on the home page.
- `frontend/src/pages/NewsPage.tsx`: Added **Publier une actualité** / Edit / Delete UI (with confirmation dialog and `role="alert"` save/upload errors), team scope selector (restricted to led teams for leaders; includes lab-wide for director/admin), featured image upload, and draft badge.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `news.*` translation keys.

### Batch 6.4 — Individual Member Page (`/membres/:slug`) & Directory Pagination
- `backend/apps/accounts/views.py`: Added public `GET /api/auth/profiles/by-slug/<slug>/` action on `MemberProfileViewSet` using the `APPROVED`-only queryset (pending, rejected, and unknown slugs return `404`) and `MemberProfileSerializer` (Law 18-07 per-field visibility enforced; hidden fields and `*_visibility` flags omitted).
- `backend/apps/accounts/tests/test_member_detail_api.py` *(new)*: 5 tests covering `by-slug` visibility levels across visitor/pending/rejected/member/owner/director, `404` for pending/rejected/unknown slugs, `/api/auth/profiles/` pagination with 23 approved members (hiding pending/rejected), `/api/publications/?author=<user_id>` pagination with 22 papers excluding other members' papers, and `/api/works/?member=<id>` visibility filtering.
- `frontend/src/hooks/useMembers.ts`: Updated `useMembers()` to fetch all pages of `/api/auth/profiles/` (no longer capped at 20) and added `useMemberBySlug(slug)`.
- `frontend/src/hooks/usePublications.ts` & `useWorks.ts`: Added `useMemberPublications(memberId)` (all pages of `?author=<id>`) and `useMemberWorks(memberId)` (all pages of `?member=<id>`).
- `frontend/src/pages/MemberDetailPage.tsx` *(new)* & `frontend/src/App.tsx`: Added `/membres/:slug` displaying photo/avatar, status, team links (`/equipes/:slug`), bio, research domains, visible contact fields, http/https-only external links (`target="_blank" rel="noopener noreferrer"`, strict ORCID ID normalization), all member publications, all visible works, and CV PDF download.
- `frontend/src/pages/MembersPage.tsx` & `TeamDetailPage.tsx`: Linked directory and team member cards to `/membres/:slug`.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `members.*` keys.

### Batch 6.5 — Useful Links Management (Director / Site Admin)
- `backend/apps/useful_links/views.py`: Converted `UsefulLinkViewSet` to `ModelViewSet` with `AllowAny` reads (still hiding `is_internal=True` from visitors, pending, and rejected users) and `IsDirectorOrAdmin` writes (`create`/`update`/`partial_update`/`destroy`).
- `backend/apps/useful_links/serializers.py`: Added `validate_url` allowing only `http://` and `https://` URLs on both create and update.
- `backend/apps/useful_links/tests/test_useful_links_api.py`: Kept internal-visibility test and added 3 tests covering director/site-admin CRUD, `403` for visitor/pending/rejected/ordinary member/team leader/pending director/rejected director, and non-`http(s)` URL rejection (`400`) on both create and update.
- `frontend/src/hooks/useUsefulLinks.ts`: Updated to fetch all pages of `/api/useful-links/` and added `createLink`/`updateLink`/`deleteLink` mutations.
- `frontend/src/pages/LinksPage.tsx`: Added **Ajouter un lien** / Edit / Delete UI (with confirmation dialog and `role="alert"` error banners) visible only to approved directors/site admins, and restricted clickable URLs to `http://`/`https://`.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `links.*` translation keys.

### Batch 6.6 — Equipment & Photos Management (Director / Site Admin)
- `backend/apps/equipment/views.py`: Converted `EquipmentViewSet` to `ModelViewSet` with `AllowAny` reads and `IsDirectorOrAdmin` writes; added `POST /api/equipment/<id>/photos/` (multipart, validated via `EquipmentPhotoSerializer` → `validate_image_upload` for size, extension, and real Pillow image content) and `DELETE /api/equipment/<id>/photos/<photo_id>/`.
- `backend/apps/equipment/serializers.py`: Auto-generates unique slugs (<= 100 chars) on create, preserves existing slug on rename, validates `booking_url` is `http://`/`https://` only, and validates `specifications` is a JSON object of scalar values.
- `backend/apps/equipment/tests/test_equipment_api.py`: Kept both existing tests and added 3 tests covering director/site-admin CRUD + slug preservation + invalid `booking_url`/`specifications`, photo upload validation (valid PNG, bad extension, fake image, oversized) + delete, and `403` for visitor/pending/rejected/ordinary member/team leader/pending director/rejected director.
- `frontend/src/hooks/useEquipment.ts`: Fetches all pages of `/api/equipment/` and adds `addEquipment`/`updateEquipment`/`deleteEquipment`/`uploadPhoto`/`deletePhoto` async mutations with query invalidation.
- `frontend/src/pages/EquipmentPage.tsx` & `EquipmentDetailPage.tsx`: Added director/site-admin create/edit/delete forms (with key-value specs editor and confirmation prompts before deleting equipment or a photo), photo upload/delete UI, and `role="alert"` error banners.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `equipment.*` translation keys.

### Batch 6.7 — Lab Settings Editing on `/laboratoire` & `/contact` (Director / Site Admin)
- `backend/apps/lab_settings/serializers.py` *(new)*: Added `LabSettingsSerializer` validating non-blank `name`, `contact_email`, and safe `https://` `map_embed_url` (empty string allowed to clear the map; rejects `http://`, `javascript:`, `data:`, `ftp://`, and malformed/whitespace URLs).
- `backend/apps/lab_settings/views.py`: Added `PATCH` (`partial=True`, preserving omitted fields) and `PUT` on `LabSettingsView` restricted to `IsDirectorOrAdmin` (`GET` remains `AllowAny`).
- `backend/apps/lab_settings/tests/test_lab_settings.py`: Kept existing test and added 3 tests covering director/site-admin partial updates preserving untouched fields, `403` for visitor/pending/rejected/ordinary member/team leader/pending director/rejected director, and validation of `map_embed_url`/`contact_email`/`name` (including clearing map URL).
- `frontend/src/hooks/useLabSettings.ts`: Added `updateLabSettings` mutation (`PATCH /api/lab-settings/`).
- `frontend/src/pages/LaboratoryPage.tsx`: Added director/site-admin **Modifier la présentation** inline form (sends only `name` and `presentation`, preserving contact info & map URL) with `role="alert"` error / `role="status"` success banners.
- `frontend/src/pages/ContactPage.tsx`: Added director/site-admin **Modifier les coordonnées** inline form (sends only `contact_email`, `contact_phone`, `address`, `map_embed_url`, preserving `name` & `presentation`), safe `https://` guard on the map `<iframe>`, and `role="alert"` error / `role="status"` success banners.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `laboratory.*` and `contact.*` translation keys.

### Batch 6.8 — Team Membership Management (Director / Site Admin Only)
- `backend/apps/teams/serializers.py`: Extracted `serialize_team_member` helper (no email, respects Law 18-07 `photo`/`research_domains` visibility) and added `TeamMemberAddSerializer` (`APPROVED` users only) & `TeamMemberRoleSerializer`.
- `backend/apps/teams/views.py`: Added `IsDirectorOrAdmin`-only actions on `TeamViewSet` — `POST /api/teams/<id>/members/` (rejects duplicates with `400`, reactivates inactive memberships), `PATCH /api/teams/<id>/members/<user_id>/` (updates `role_in_team`), and `DELETE /api/teams/<id>/members/<user_id>/` (keeps user account; **blocks removing the team's current leader with HTTP 400 until another leader is assigned**). **Decision:** only approved directors/site admins manage team memberships, **not** team leaders.
- `backend/apps/teams/tests/test_teams_api.py`: Added 3 tests covering director/site-admin add/role-update/remove + reactivation + `400` on duplicate/pending/rejected/unknown users, blocking removal of current leader until another leader is assigned, and `403` for visitor/pending/rejected/ordinary member/**own team leader**/**other team leader**/pending director/rejected director.
- `frontend/src/hooks/useTeams.ts`: Added `addTeamMember`, `updateTeamMember`, and `removeTeamMember` mutations invalidating `['teams']`, `['team']`, `['members']`, and `['member-by-slug']`.
- `frontend/src/pages/TeamDetailPage.tsx`: Added director/site-admin-only **Ajouter un membre** form, inline **Modifier le rôle** editor, and confirmed **Retirer** button with `role="status"`/`role="alert"` feedback.
- `frontend/src/locales/fr/translation.json` & `en/translation.json`: Added `teams.*` membership translation keys.

### Batch 6.9 — Password Login Gate (`DJANGO_ENABLE_PASSWORD_LOGIN`)
- `backend/config/settings.py`: Added `ENABLE_PASSWORD_LOGIN` read from `DJANGO_ENABLE_PASSWORD_LOGIN` (default `False`, completely independent of `DEBUG`).
- `backend/config/urls.py`: Added `_password_auth_guard` wrapping `/accounts/login/`, `/accounts/reauthenticate/`, `/accounts/password/change/`, `/accounts/password/set/`, and `/accounts/password/reset/` (and done/key sub-routes) before `include("allauth.urls")`, returning HTTP `403` JSON when disabled. Google OAuth (`/accounts/google/login/`) and Django admin (`/admin/login/` via `ModelBackend`) remain enabled.
- `backend/apps/accounts/adapters.py`: Overrode `LitanAccountAdapter.pre_login()` to refuse `status=REJECTED` accounts (`403` JSON) even when password login is enabled for local demo testing.
- `.env.example` & `README.md`: Documented `DJANGO_ENABLE_PASSWORD_LOGIN=False` (keep `False` in production; set `True` only in local `.env` for demo testing).
- `backend/apps/accounts/tests/test_password_login_gate.py` *(new)*: 4 tests verifying default `False` independent of `DEBUG=True`, all password routes blocked when `False`, Google login and `/admin/login/` still working when `False`, and approved-allowed / `REJECTED`-refused behavior when `True`.

---

## 2. Extra Fixes (beyond original work list)
- **CRITICAL — `backend/apps/publications/serializers.py`**: Removed `depth = 1` (leaked `User.password` hash and `email` to visitors).
- **`backend/apps/teams/urls.py`**: Reordered `slug/<slug:old_slug>/` before `include(router.urls)`.
- **`backend/apps/offers/views.py`**: Self-validation guard + hiding unvalidated offers with `404`.
- **`backend/apps/offers/views.py` (Batch 4.4)**: Blocked regular members from setting `status=REJECTED` directly on own offers, and recorded `validated_by` / `validated_at` on `perform_create`/`perform_update` validation.
- **`backend/requirements.txt` (Batch 4.5)**: Pinned `pydyf==0.10.0` to fix `WeasyPrint 62.3` `AttributeError: 'super' object has no attribute 'transform'` with `pydyf 0.13.0`.
- **`backend/apps/accounts/views.py`**: Self-rejection safeguard (400).
- **`backend/apps/publications/views.py`**: Added `?download=1` `.bib` attachment download on BibTeX endpoints.
- **`frontend/src/hooks/useOffers.ts` & `useEquipment.ts`**: Fixed broken TypeScript mutation signatures.
- **`frontend/src/pages/PublicationsPage.tsx` & `OffersPage.tsx`**: Fixed `t('publications.type')` / `t('offers.type')` (were objects, not strings) by adding `typeLabel` keys and looking up `t('...type.<value>')`.
- **`frontend/src/components/layout/Header.tsx` & `Footer.tsx`**: Replaced hard-coded strings (`"Laboratoire LITAN"`, `"Navigation principale"`, `"Navigation rapide"`, `"ESTIN, Béjaïa..."`) with translation keys.
- **`frontend/src/hooks/useUsefulLinks.ts`**: Aligned `UsefulLink` interface with `UsefulLinkSerializer` (`category`, `description`, `order`; removed non-existent `created_at`) and changed `retry: true` to `retry: 1`.
- **`frontend/src/pages/LinksPage.tsx`**: Removed duplicate error message, guarded empty/list states with `!isLoading && !error`, displayed `category` and `is_internal` badges.
- **`frontend/src/components/layout/Header.tsx`**: Added `/actualites` to `NAV_ITEMS`, `whitespace-nowrap` on nav links, and FR/EN switcher inside mobile menu.
- **`frontend/src/services/api.ts`**: Deleted default `Content-Type: application/json` header when request body is `FormData` so photo uploads send a proper multipart boundary.
- **`backend/apps/equipment/admin.py` (Batch 4.6)**: Attached `EquipmentPhotoAdminForm` calling `validate_image_upload` so image uploads via Django Admin are validated as well as DRF uploads.
- **`docker-compose.yml` & `frontend/nginx.conf` (post-Batch 4.6 media/cache fix)**: Mounted existing `backend_media` volume read-only into `frontend` (`/usr/share/nginx/media:ro`), served `/media/` directly via Nginx (`alias`, `autoindex off`, `X-Content-Type-Options: nosniff`) so media also works when `DEBUG=False`, and added `Cache-Control: no-cache` on `location /` so browsers revalidate `index.html` after rebuilds.
- **`frontend/src/components/layout/AppShell.tsx` (Batch 5)**: Replaced hard-coded French skip-link text with `t('nav.skipToContent')` and synced `document.documentElement.lang` with the active FR/EN language.
- **`frontend/src/components/layout/Header.tsx` (Batch 5)**: Added active-state highlight and `aria-pressed` on the desktop FR/EN switcher buttons to match the mobile menu.

---

## 3. Tests & Build
- **Backend tests:** Full suite at end of Batch 6.9: **99 passed, 0 failed** (8 warnings). Includes 4 new tests in `accounts/tests/test_password_login_gate.py`.
- **Frontend build:** `docker compose up -d --build frontend` **passed** at end of Batch 6.8 (including `tsc && vite build`).
- **Public API smoke check**: 9/9 public endpoints returned HTTP 200 JSON (verified at end of Batch 3); `/api/equipment/`, `/api/equipment/1/`, and `/media/equipment/photos/photo-test_MUYu1hs.png` verified HTTP 200 after Nginx media mount fix.

---

## 4. Not Done Yet
- **Phase 1 remaining confirmations / items not built here:**
  - Confirm official full expansion of **LITAN** with the team (not spelled out in `docs/cahier_des_charges.pdf`; previously `README.md` said `Nâama` while `frontend/src/locales/fr/translation.json` line 32 says `"Laboratoire d'Informatique et Technologies Avancées du Numérique"` — kept only `LITAN` in `README.md`).
  - Manual visual check of `/direction/comptes`, mobile drawer, and keyboard navigation in a live browser (not performed here).
  - All Phase 1 ("essentiel") member-facing CRUD UIs are now implemented (member works on `/mon-profil`, team page editor & `/equipes/:slug`, news publishing on `/actualites`).
  - Known issue (not changed): `settings.py` has `SOCIALACCOUNT_LOGIN_ON_GET = True`.
  - Phase 2/3 items (out of scope for Phase 1): events calendar, research project pages, global search, multiple CV templates & English CV, ORCID import, external associate account workflow, online offer applications, dashboard/stats, annual PDF report, deployment guide/user guides/"note de choix".

---

## 5. Known Bugs / Decisions (for "note de choix")
- **Upload validators in serializers (not models):** No DB migrations needed.
- **Disallowed profile fields omitted (not `null`):** Strict Law 18-07 compliance.
- **Pending/rejected authenticated users treated as visitors:** Never receive `internal` data.
- **`TeamSlugRedirectView` returns HTTP 200 JSON:** Matches docstring contract for SPA routing.
- **`BibtexListExportView` empty returns 200 `{"bibtex": ""}`.**
- **`Leader` / `author.member` / `supervisor_name` omit `email` and hide non-`APPROVED` users.
- **Known issue (not changed yet):** `settings.py` has `SOCIALACCOUNT_LOGIN_ON_GET = True`.
- **Existing `test_litan` DB:** Run pytest with `--reuse-db`.
- **Team membership management:** Only approved directors and site admins can add, remove, or change the role of team members; team leaders cannot manage memberships (they edit only their team's `description` and `research_axes`). Removing a team's current leader is blocked until another leader is assigned.
- **Schema quirk noted (not changed, needs model approval):** `Team.acronym` is unique and non-null, so two teams cannot both have an empty `acronym=""`.
- **Documentation maintenance:** Progress notes are organized by implementation batch, with completed work, verification results, and remaining tasks recorded separately.

---

## 6. Final retouches - Riham
- **Two-row desktop header** (`frontend/src/components/layout/Header.tsx`, `frontend/src/index.css`, commit `1c32bc8`): Split the sticky desktop header (`sticky top-0 z-40`) into a top bar (logo, FR/EN switcher, auth controls with `max-w-[14rem] truncate` on the profile link) and a full-width second row showing all 10 nav items with `flex flex-wrap items-center gap-1` and active-page highlighting. Removed horizontal scrolling and the unused `.nav-scrollbar` CSS rules (confirmed unused elsewhere in `frontend/`). Mobile drawer and keyboard navigation preserved.
- **New home page** (`frontend/src/pages/HomePage.tsx`, `frontend/src/locales/fr/translation.json`, `frontend/src/locales/en/translation.json`): Added a blue gradient hero (`primary-900` → `primary-700` → `primary-600`) with subtle inline SVG background and two CTAs (`/laboratoire`, `/publications`) with white `focus-visible` outlines; added a lab introduction section displaying `useLabSettings().presentation` clamped to 4 lines (`line-clamp-4`) with a link to `/laboratoire` (no invented facts or numbers); added four quick-access cards (Équipes, Publications, Équipements, Offres) with inline SVG icons; balanced the recent-news grid for 1, 2, or 3 items using full literal Tailwind class names; kept recent publications. Added corresponding `home.*` keys in both `fr` and `en` translation files.
- **Complete footer** (`frontend/src/components/layout/Footer.tsx`): Added Membres (`/membres`), Équipements (`/equipements`), and Liens utiles (`/liens`) to quick navigation using existing `nav.*` keys, arranged all 9 links in a compact 2-column grid for mobile and desktop, and raised copyright text contrast (`text-gray-500` → `text-gray-400`).
- **Favicon** (`frontend/public/favicon.svg`, `frontend/index.html`): Created a blue rounded `"L"` SVG favicon (`#1e4096`) matching the header logo and updated `index.html` from `/vite.svg` to `/favicon.svg`. Confirmed `frontend/Dockerfile` copies `public/` into `dist/` via Vite and verified `/usr/share/nginx/html/favicon.svg` exists in the running `litan_frontend` container.
- **Offer deadline date format** (`frontend/src/pages/OffersPage.tsx`): Added `formatDeadline()` using `Date.UTC` + `toLocaleDateString(i18n.language, { timeZone: 'UTC' })` so displayed deadlines follow the active language (`25/12/2026` in FR, `12/25/2026` in EN) matching `NewsPage.tsx` without timezone shifts. Display only; form `<input type="date">` and API payload unchanged.

### Real Test & Build Results
- **Backend tests:** `docker compose exec -T backend pytest --reuse-db` → **102 passed, 0 failed** (8 warnings, 22.44s).
- **Frontend build:** `docker compose up -d --build frontend` → **exit code 0**, `tsc && vite build` passed (`191 modules transformed`, 4.21s; `dist/index.html` 0.49 kB, `dist/assets/index-BixM5R-D.css` 24.56 kB, `dist/assets/index-CNMGsIGy.js` 523.07 kB — existing Vite > 500 kB chunk warning).

### Not done
- Confirm the official full name of LITAN.
- Official logo (current `"L"` badge and favicon are placeholders).
- Official spelling of the school name in the footer (`Technologie` or `Technologies`).
- Replace the demo data with real content.
