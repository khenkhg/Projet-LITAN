import re
import requests


CROSSREF_API_URL = "https://api.crossref.org/works/"
HEADERS = {
    "User-Agent": "LITAN-Research-Platform/1.0 (mailto:contact@estin.dz)",
}

TYPE_MAPPING = {
    "journal-article": "journal",
    "proceedings-article": "conference",
    "book-chapter": "book_chapter",
    "monograph": "book_chapter",
    "book": "book_chapter",
    "dissertation": "thesis",
    "posted-content": "preprint",
    "peer-review": "other",
    "standard": "other",
    "dataset": "other",
}


def clean_doi(doi: str) -> str:
    doi = doi.strip()
    doi = re.sub(r"^https?://(dx\.)?doi\.org/", "", doi, flags=re.IGNORECASE)
    return doi.strip()


def fetch_crossref_metadata(doi: str) -> dict:
    """
    Fetches publication metadata from the Crossref REST API.
    Returns a normalized dict of fields suitable for Publication creation.
    """
    normalized_doi = clean_doi(doi)
    url = f"{CROSSREF_API_URL}{normalized_doi}"

    try:
        response = requests.get(url, headers=HEADERS, timeout=10)
    except requests.RequestException as e:
        raise ValueError(f"Impossible de contacter l'API Crossref : {str(e)}")

    if response.status_code == 404:
        raise ValueError(f"DOI '{normalized_doi}' introuvable dans la base Crossref.")
    elif response.status_code != 200:
        raise ValueError(f"Erreur API Crossref ({response.status_code}).")

    data = response.json().get("message", {})

    # Title
    titles = data.get("title", [])
    title = titles[0] if titles else "Sans titre"

    # Type
    crossref_type = data.get("type", "other")
    pub_type = TYPE_MAPPING.get(crossref_type, "other")

    # Year
    year = None
    date_parts = (
        data.get("published-print", {}).get("date-parts")
        or data.get("published-online", {}).get("date-parts")
        or data.get("issued", {}).get("date-parts")
        or data.get("created", {}).get("date-parts")
    )
    if date_parts and date_parts[0] and date_parts[0][0]:
        year = int(date_parts[0][0])

    if not year:
        year = 2024

    # Publication date
    pub_date = None
    if date_parts and len(date_parts[0]) >= 3:
        try:
            pub_date = f"{date_parts[0][0]:04d}-{date_parts[0][1]:02d}-{date_parts[0][2]:02d}"
        except (ValueError, TypeError):
            pub_date = None

    # Venue
    container_titles = data.get("container-title", [])
    venue = container_titles[0] if container_titles else data.get("publisher", "")

    # Volume, issue, pages
    volume = data.get("volume", "")
    issue = data.get("issue", "")
    page = data.get("page", "")

    # URL
    resource_url = data.get("URL", f"https://doi.org/{normalized_doi}")

    # Abstract
    abstract = data.get("abstract", "")
    # Strip basic JATS XML tags if present in abstract
    if abstract:
        abstract = re.sub(r"<[^>]+>", "", abstract).strip()

    # Authors
    authors_data = []
    for item in data.get("author", []):
        given = item.get("given", "").strip()
        family = item.get("family", "").strip()
        name = f"{given} {family}".strip() or item.get("name", "").strip()
        if name:
            authors_data.append({"author_name": name})

    return {
        "title": title,
        "publication_type": pub_type,
        "year": year,
        "publication_date": pub_date,
        "venue": venue,
        "volume": volume,
        "issue": issue,
        "pages": page,
        "doi": normalized_doi,
        "url": resource_url,
        "abstract": abstract,
        "authors": authors_data,
    }
