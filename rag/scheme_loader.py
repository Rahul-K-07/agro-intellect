"""
rag/scheme_loader.py
--------------------
Loads the agriculture_schemes.csv dataset and converts each row into a
text document suitable for embedding + metadata for retrieval.
"""

import os
import csv
import logging
from typing import List, Tuple, Dict, Any

logger = logging.getLogger(__name__)

# Resolve CSV path relative to project root (parent of rag/)
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_CSV_PATH = os.path.join(_PROJECT_ROOT, "agriculture_schemes.csv")


def _safe(val: Any, default: str = "") -> str:
    """Return stripped string or default for missing/NaN values."""
    if val is None:
        return default
    s = str(val).strip()
    return s if s and s.lower() not in ("nan", "none", "") else default


def _build_document(row: Dict[str, str]) -> str:
    """Combine relevant CSV fields into a single embeddable text block."""
    parts = []

    name = _safe(row.get("name"))
    if name:
        parts.append(f"Scheme Name: {name}")

    desc = _safe(row.get("description"))
    if desc:
        parts.append(f"Description: {desc}")

    benefits = _safe(row.get("benefits"))
    if benefits:
        parts.append(f"Benefits: {benefits}")

    eligibility = _safe(row.get("eligibility_criteria"))
    if eligibility:
        parts.append(f"Eligibility: {eligibility}")

    application = _safe(row.get("application_process"))
    if application:
        parts.append(f"Application Process: {application}")

    level = _safe(row.get("level"))
    if level:
        parts.append(f"Level: {level}")

    state = _safe(row.get("state"))
    if state:
        parts.append(f"State: {state}")

    return "\n".join(parts)


def load_scheme_documents(
    csv_path: str = DEFAULT_CSV_PATH,
) -> List[Tuple[str, Dict[str, Any]]]:
    """
    Load the agriculture schemes CSV and return a list of (document_text, metadata) tuples.

    Parameters
    ----------
    csv_path : str
        Path to agriculture_schemes.csv

    Returns
    -------
    List of (text, metadata) tuples ready for ChromaDB ingestion.
    """
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"Schemes CSV not found at: {csv_path}")

    documents: List[Tuple[str, Dict[str, Any]]] = []

    with open(csv_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for i, row in enumerate(reader):
            name = _safe(row.get("name"))
            if not name:
                continue  # skip rows with no name

            doc_text = _build_document(row)
            if len(doc_text.strip()) < 20:
                continue  # skip essentially empty documents

            metadata = {
                "name": name,
                "slug": _safe(row.get("slug")),
                "description": _safe(row.get("description"))[:500],  # truncate for storage
                "benefits": _safe(row.get("benefits"))[:300],
                "eligibility": _safe(row.get("eligibility_criteria"))[:300],
                "application_process": _safe(row.get("application_process"))[:300],
                "official_link": _safe(row.get("official_link")),
                "level": _safe(row.get("level"), "central"),
                "state": _safe(row.get("state")),
                "target_gender": _safe(row.get("target_gender")),
                "target_income_max": _safe(row.get("target_income_max")),
                "min_age": _safe(row.get("min_age")),
                "max_age": _safe(row.get("max_age")),
                "is_bpl": _safe(row.get("is_bpl"), "f"),
                "doc_id": f"scheme_{i}",
            }

            documents.append((doc_text, metadata))

    logger.info(f"Loaded {len(documents)} scheme documents from {csv_path}")
    return documents


if __name__ == "__main__":
    docs = load_scheme_documents()
    print(f"Total documents: {len(docs)}")
    print("\nSample document:\n")
    print(docs[0][0])
    print("\nMetadata:", docs[0][1])
