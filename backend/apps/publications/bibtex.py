import re
import unicodedata


def slugify_key(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^\w\s-]", "", text).strip().lower()
    return re.sub(r"[-\s]+", "", text)


def publication_to_bibtex(pub) -> str:
    """
    Generates a BibTeX entry for a given Publication instance.
    """
    authors = pub.authors.all()
    if authors.exists():
        author_str = " and ".join(a.author_name for a in authors)
        first_author_surname = authors[0].author_name.split()[-1]
    else:
        author_str = "Laboratoire LITAN"
        first_author_surname = "litan"

    title_words = pub.title.split()
    first_word = title_words[0] if title_words else "pub"
    cite_key = f"{slugify_key(first_author_surname)}{pub.year}{slugify_key(first_word)}"

    # Map publication type to BibTeX entry type
    type_map = {
        "journal": "article",
        "conference": "inproceedings",
        "book_chapter": "incollection",
        "thesis": "phdthesis",
        "patent": "misc",
        "preprint": "article",
        "other": "misc",
    }
    entry_type = type_map.get(pub.publication_type, "misc")

    lines = [f"@{entry_type}{{{cite_key},"]
    lines.append(f"  title = {{{pub.title}}},")
    lines.append(f"  author = {{{author_str}}},")
    lines.append(f"  year = {{{pub.year}}},")

    if pub.venue:
        if entry_type == "article":
            lines.append(f"  journal = {{{pub.venue}}},")
        elif entry_type in ("inproceedings", "incollection"):
            lines.append(f"  booktitle = {{{pub.venue}}},")
        elif entry_type == "phdthesis":
            lines.append(f"  school = {{{pub.venue}}},")
        else:
            lines.append(f"  howpublished = {{{pub.venue}}},")

    if pub.volume:
        lines.append(f"  volume = {{{pub.volume}}},")
    if pub.issue:
        lines.append(f"  number = {{{pub.issue}}},")
    if pub.pages:
        lines.append(f"  pages = {{{pub.pages}}},")
    if pub.doi:
        lines.append(f"  doi = {{{pub.doi}}},")
    if pub.url:
        lines.append(f"  url = {{{pub.url}}},")

    # Remove trailing comma on last field
    lines[-1] = lines[-1].rstrip(",")
    lines.append("}")

    return "\n".join(lines)


def publications_to_bibtex(queryset) -> str:
    entries = [publication_to_bibtex(pub) for pub in queryset]
    return "\n\n".join(entries) + "\n"
