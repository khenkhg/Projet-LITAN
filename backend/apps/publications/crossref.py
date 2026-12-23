"""
Crossref public API client & metadata mapper for DOI import.
Docs: https://api.crossref.org/swagger-ui/index.html
"""

from datetime import date
import html
import re
from urllib.parse import quote

import requests

from .models import PublicationType

CROSSREF_API_BASE = "https://api.crossref.org/works/"
CROSSREF_USER_AGENT = "LITAN-Website/1.0 (mailto:litan@estin.dz)"
CROSSREF_TIMEOUT_SECONDS = 8

# Strict DOI syntax per ISO 26324 (prevents SSRF / path traversal).
DOI_PATTERN = re.compile(r"^10\.\d{4,9}/[-._;()/:A-Za-z0-9]+$")
DOI_PREFIX_PATTERN = re.compile(r"^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)", re.IGNORECASE)
TAG_PATTERN = re.compile(r"<[^>]+>")

CROSSREF_TYPE_MAP = {
    "journal-article": PublicationType.JOURNAL,
    "proceedings-article": PublicationType.CONFERENCE,
    "book-chapter": PublicationType.BOOK_CHAPTER,
    "book-section": PublicationType.BOOK_CHAPTER,
    "dissertation": PublicationType.THESIS,
    "posted-content": PublicationType.PREPRINT,
}


class CrossrefError(Exception):
    """Domain error raised when a DOI cannot be validated or fetched from Crossref."""


def normalize_doi(raw_doi: str) -> str:
    """Strip whitespace and common DOI URL/label prefixes."""
    cleaned = DOI_PREFIX_PATTERN.sub("", (raw_doi or "").strip()).strip()
    if not DOI_PATTERN.match(cleaned):
        raise CrossrefError("Format DOI invalide.")
    return cleaned


def _extract_date(message: dict) -> tuple[int, date | None]:
    for key in ("published-print", "published-online", "issued", "created"):
        parts_list = (message.get(key) or {}).get("date-parts") or []
        if parts_list and isinstance(parts_list[0], list) and parts_list[0]:
            parts = parts_list[0]
            try:
                year = int(parts[0])
            except (TypeError, ValueError):
                continue
            pub_date = None
            if len(parts) >= 3:
                try:
                    pub_date = date(year, int(parts[1]), int(parts[2]))
                except (TypeError, ValueError):
                    pub_date = None
            return year, pub_date
    return date.today().year, None


def _clean_text(value: str | None) -> str:
    if not value:
        return ""
    return html.unescape(TAG_PATTERN.sub("", str(value))).strip()


def _parse_authors(message: dict) -> list[dict]:
    authors = []
    for item in message.get("author") or []:
        if not isinstance(item, dict):
            continue
        given = (item.get("given") or "").strip()
        family = (item.get("family") or "").strip()
        full = f"{given} {family}".strip() or (item.get("name") or "").strip()
        if not full:
            continue
        authors.append(
            {
                "author_name": full[:200],
                "given": given,
                "family": family,
            }
        )
    return authors


def fetch_crossref_work(raw_doi: str) -> dict:
    """
    Fetch and map Crossref metadata for a DOI into Publication field values.
    Raises CrossrefError on invalid DOI, 404, network error, or malformed response.
    """
    doi = normalize_doi(raw_doi)
    url = f"{CROSSREF_API_BASE}{quote(doi, safe='')}"

    try:
        resp = requests.get(
            url,
            headers={"User-Agent": CROSSREF_USER_AGENT, "Accept": "application/json"},
            timeout=CROSSREF_TIMEOUT_SECONDS,
        )
    except requests.Timeout as exc:
        raise CrossrefError("Délai d'attente dépassé lors de l'appel à Crossref.") from exc
    except requests.RequestException as exc:
        raise CrossrefError("Erreur réseau lors de la récupération Crossref.") from exc

    if resp.status_code == 404:
        raise CrossrefError("DOI introuvable sur Crossref.")
    if resp.status_code >= 400:
        raise CrossrefError(f"Erreur Crossref (HTTP {resp.status_code}).")

    try:
        payload = resp.json()
        message = payload.get("message") or {}
    except ValueError as exc:
        raise CrossrefError("Réponse Crossref invalide.") from exc

    titles = message.get("title") or []
    title = _clean_text(titles[0]) if titles else ""
    if not title:
        raise CrossrefError("Métadonnées Crossref incomplètes (titre manquant).")

    year, pub_date = _extract_date(message)
    venues = message.get("container-title") or []
    venue = _clean_text(venues[0]) if venues else ""
    crossref_type = (message.get("type") or "").lower()

    return {
        "doi": doi,
        "title": title[:500],
        "publication_type": CROSSREF_TYPE_MAP.get(crossref_type, PublicationType.OTHER),
        "year": year,
        "publication_date": pub_date,
        "venue": venue[:300],
        "volume": str(message.get("volume") or "")[:20],
        "issue": str(message.get("issue") or "")[:20],
        "pages": str(message.get("page") or "")[:30],
        "url": str(message.get("URL") or f"https://doi.org/{doi}")[:200],
        "abstract": _clean_text(message.get("abstract")),
        "authors": _parse_authors(message),
    }
