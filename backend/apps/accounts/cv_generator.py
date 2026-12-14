import html
from django.utils.html import escape
import weasyprint
from apps.accounts.models import VisibilityLevel, AccountStatus
from apps.works.models import MemberWork
from apps.publications.models import Publication


def can_view_field(visibility: str, profile_owner, viewer) -> bool:
    if not viewer or not viewer.is_authenticated or not viewer.is_approved:
        return visibility == VisibilityLevel.PUBLIC
    if viewer == profile_owner or viewer.can_manage_site:
        return True
    return visibility in (VisibilityLevel.PUBLIC, VisibilityLevel.INTERNAL)


def generate_member_cv_html(profile, viewer=None) -> str:
    user = profile.user
    full_name = escape(user.get_full_name() or user.email)
    member_type_str = escape(user.get_member_type_display() if user.member_type else "Chercheur")

    # Team
    membership = user.team_memberships.filter(is_active=True).select_related("team").first()
    team_name = escape(membership.team.name if membership else (user.led_teams.first().name if user.led_teams.exists() else ""))

    # Contact details respecting privacy
    contact_email = escape(profile.contact_email or user.email) if can_view_field(profile.email_visibility, user, viewer) else ""
    phone = escape(profile.phone) if can_view_field(profile.phone_visibility, user, viewer) else ""
    office = escape(profile.office_location) if can_view_field(profile.office_location_visibility, user, viewer) else ""

    # Bio & Research domains
    bio = escape(profile.bio) if can_view_field(profile.bio_visibility, user, viewer) else ""
    domains = escape(profile.research_domains) if can_view_field(profile.research_domains_visibility, user, viewer) else ""

    # External links
    links = []
    if can_view_field(profile.links_visibility, user, viewer):
        if profile.orcid_id:
            links.append(f"ORCID: {escape(profile.orcid_id)}")
        if profile.google_scholar_url:
            links.append(f"<a href='{escape(profile.google_scholar_url)}'>Google Scholar</a>")
        if profile.researchgate_url:
            links.append(f"<a href='{escape(profile.researchgate_url)}'>ResearchGate</a>")
        if profile.linkedin_url:
            links.append(f"<a href='{escape(profile.linkedin_url)}'>LinkedIn</a>")
        if profile.website_url:
            links.append(f"<a href='{escape(profile.website_url)}'>Site web</a>")

    # Works
    works_qs = MemberWork.objects.filter(member=user, include_in_cv=True).order_by("order", "-start_date")
    if not viewer or not viewer.is_authenticated or not viewer.is_approved:
        works_qs = works_qs.filter(visibility=VisibilityLevel.PUBLIC)
    elif not (viewer == user or viewer.can_manage_site):
        works_qs = works_qs.filter(visibility__in=[VisibilityLevel.PUBLIC, VisibilityLevel.INTERNAL])

    works_items = list(works_qs)

    # Publications
    pubs = (
        Publication.objects.filter(authors__member=user)
        .prefetch_related("authors")
        .distinct()
        .order_by("-year", "title")
    )

    # HTML Construction
    html_out = f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Curriculum Vitae – {full_name}</title>
<style>
    @page {{
        size: A4;
        margin: 20mm;
        @bottom-right {{
            content: "Page " counter(page) " / " counter(pages);
            font-size: 9pt;
            color: #666;
        }}
    }}
    body {{
        font-family: 'DejaVu Sans', Arial, sans-serif;
        color: #222;
        line-height: 1.5;
        font-size: 10.5pt;
    }}
    .header {{
        border-bottom: 2px solid #1e3a8a;
        padding-bottom: 12px;
        margin-bottom: 20px;
    }}
    .name {{
        font-size: 22pt;
        font-weight: bold;
        color: #1e3a8a;
        margin: 0;
    }}
    .affiliation {{
        font-size: 12pt;
        font-weight: 600;
        color: #4b5563;
        margin-top: 4px;
    }}
    .meta {{
        font-size: 9.5pt;
        color: #4b5563;
        margin-top: 8px;
    }}
    .meta span {{
        margin-right: 15px;
    }}
    h2 {{
        font-size: 13pt;
        color: #1e3a8a;
        border-bottom: 1px solid #e5e7eb;
        padding-bottom: 4px;
        margin-top: 20px;
        margin-bottom: 10px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }}
    .section-content {{
        margin-bottom: 15px;
    }}
    .item {{
        margin-bottom: 10px;
    }}
    .item-title {{
        font-weight: bold;
    }}
    .item-meta {{
        font-size: 9pt;
        color: #6b7280;
    }}
    .item-desc {{
        margin-top: 2px;
        font-size: 10pt;
    }}
    ul.pub-list {{
        padding-left: 20px;
        margin-top: 5px;
    }}
    ul.pub-list li {{
        margin-bottom: 8px;
        font-size: 10pt;
    }}
</style>
</head>
<body>

<div class="header">
    <div class="name">{full_name}</div>
    <div class="affiliation">{member_type_str}{f" — {team_name}" if team_name else ""} | Laboratoire LITAN (ESTIN)</div>
    <div class="meta">
        {f"<span>E-mail : {contact_email}</span>" if contact_email else ""}
        {f"<span>Tél : {phone}</span>" if phone else ""}
        {f"<span>Bureau : {office}</span>" if office else ""}
        {f"<span>{' | '.join(links)}</span>" if links else ""}
    </div>
</div>
"""

    if domains:
        html_out += f"""
<h2>Domaines de recherche</h2>
<div class="section-content">
    <p>{domains}</p>
</div>
"""

    if bio:
        html_out += f"""
<h2>Biographie</h2>
<div class="section-content">
    <p>{bio}</p>
</div>
"""

    if works_items:
        html_out += """
<h2>Projets, Stages et Encadrements</h2>
<div class="section-content">
"""
        for w in works_items:
            cat_label = escape(w.get_category_display())
            role_label = f" ({escape(w.role)})" if w.role else ""
            dates = []
            if w.start_date:
                dates.append(str(w.start_date.year))
            if w.end_date:
                dates.append(str(w.end_date.year))
            elif w.status == "ongoing":
                dates.append("En cours")
            date_str = " - ".join(dates) if dates else ""

            html_out += f"""
    <div class="item">
        <div class="item-title">{escape(w.title)} <span class="item-meta">[{cat_label}{role_label}] {f'— {date_str}' if date_str else ''}</span></div>
        {f'<div class="item-desc">{escape(w.description)}</div>' if w.description else ''}
        {f'<div class="item-meta">Partenaire/Institution : {escape(w.institution_or_partner)}</div>' if w.institution_or_partner else ''}
    </div>
"""
        html_out += "</div>\n"

    if pubs.exists():
        html_out += """
<h2>Publications Scientifiques</h2>
<div class="section-content">
    <ul class="pub-list">
"""
        for pub in pubs:
            author_names = ", ".join(escape(a.author_name) for a in pub.authors.all())
            venue = f", <em>{escape(pub.venue)}</em>" if pub.venue else ""
            doi_str = f", DOI: {escape(pub.doi)}" if pub.doi else ""
            html_out += f"""
        <li>
            <strong>{author_names}</strong> ({pub.year}). {escape(pub.title)}{venue}{doi_str}.
        </li>
"""
        html_out += """
    </ul>
</div>
"""

    html_out += """
</body>
</html>
"""
    return html_out


def generate_member_cv_pdf(profile, viewer=None) -> bytes:
    html_content = generate_member_cv_html(profile, viewer)
    return weasyprint.HTML(string=html_content).write_pdf()
