"""
rag/retriever.py
----------------
ChromaDB-backed vector store for government scheme retrieval.

On first run: embeds all 948 scheme documents with sentence-transformers
              and persists the collection to vector_db/schemes_db/
On subsequent runs: loads the existing persisted collection (no re-embedding).

Usage:
    from rag.retriever import retrieve_schemes
    results = retrieve_schemes("tractor subsidy for small farmers", k=5)
"""

import os
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)

_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VECTOR_DB_PATH = os.path.join(_PROJECT_ROOT, "vector_db", "schemes_db")
COLLECTION_NAME = "agriculture_schemes"
EMBEDDING_MODEL = "all-MiniLM-L6-v2"

# Module-level cache so the retriever is only initialised once per process
_retriever_instance = None


class SchemeRetriever:
    """Wraps ChromaDB and sentence-transformers for scheme similarity search."""

    def __init__(self):
        self.embedding_model = None
        self.client = None
        self.collection = None
        self._ready = False
        self._init()

    # ------------------------------------------------------------------
    # Initialisation
    # ------------------------------------------------------------------

    def _init(self):
        try:
            import chromadb
            from sentence_transformers import SentenceTransformer

            # Persist to disk so embeddings survive restarts
            self.client = chromadb.PersistentClient(path=VECTOR_DB_PATH)
            self.embedding_model = SentenceTransformer(EMBEDDING_MODEL)

            # Check if collection already exists and has documents
            existing = [c.name for c in self.client.list_collections()]
            if COLLECTION_NAME in existing:
                self.collection = self.client.get_collection(COLLECTION_NAME)
                count = self.collection.count()
                logger.info(f"✅ Loaded existing ChromaDB collection: {count} schemes indexed")
                self._ready = True
            else:
                logger.info("ChromaDB collection not found — building index from CSV…")
                self._build_index()

        except ImportError as e:
            logger.warning(f"RAG dependencies not installed ({e}). RAG disabled.")
        except Exception as e:
            logger.error(f"SchemeRetriever init error: {e}")

    def _build_index(self):
        """Index all scheme documents into ChromaDB (runs once)."""
        from rag.scheme_loader import load_scheme_documents

        docs = load_scheme_documents()
        if not docs:
            logger.error("No documents loaded — skipping index build.")
            return

        # Create collection with cosine similarity
        self.collection = self.client.create_collection(
            name=COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )

        # Batch-embed for efficiency (sentence_transformers handles batching internally)
        texts = [d[0] for d in docs]
        metadatas = [d[1] for d in docs]
        ids = [m["doc_id"] for m in metadatas]

        logger.info(f"Embedding {len(texts)} scheme documents…")
        raw_embs = self.embedding_model.encode(
            texts,
            show_progress_bar=False,
            batch_size=64,
        )
        embeddings = raw_embs.tolist()

        # Add in batches of 200 to avoid ChromaDB limits
        batch_size = 200
        for i in range(0, len(texts), batch_size):
            self.collection.add(
                embeddings=embeddings[i : i + batch_size],
                documents=texts[i : i + batch_size],
                metadatas=metadatas[i : i + batch_size],
                ids=ids[i : i + batch_size],
            )

        logger.info(f"✅ ChromaDB index built: {self.collection.count()} schemes")
        self._ready = True

    # ------------------------------------------------------------------
    # Search
    # ------------------------------------------------------------------

    def search(self, query: str, k: int = 5) -> List[Dict[str, Any]]:
        """
        Embed the query and retrieve the top-k most relevant schemes.

        Returns
        -------
        List of dicts with schema:
            name, description, benefits, eligibility, official_link,
            application_process, level, state, score
        """
        if not self._ready or self.collection is None:
            logger.warning("Retriever not ready — returning empty results.")
            return []

        query_embedding = self.embedding_model.encode([query])[0].tolist()

        results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=min(k, self.collection.count()),
            include=["metadatas", "distances"],
        )

        schemes = []
        metadatas = results.get("metadatas", [[]])[0]
        distances = results.get("distances", [[]])[0]

        for meta, dist in zip(metadatas, distances):
            # Convert cosine distance → similarity score (0–1)
            score = round(1 - float(dist), 4)
            schemes.append(
                {
                    "name": meta.get("name", ""),
                    "description": meta.get("description", ""),
                    "benefits": meta.get("benefits", ""),
                    "eligibility": meta.get("eligibility", ""),
                    "application_process": meta.get("application_process", ""),
                    "official_link": meta.get("official_link", ""),
                    "level": meta.get("level", ""),
                    "state": meta.get("state", ""),
                    "target_gender": meta.get("target_gender", ""),
                    "is_bpl": meta.get("is_bpl", "f"),
                    "score": score,
                }
            )

        return schemes


# ------------------------------------------------------------------
# Module-level helpers
# ------------------------------------------------------------------

def get_retriever() -> Optional[SchemeRetriever]:
    """Return the singleton SchemeRetriever, initialising it if needed."""
    global _retriever_instance
    if _retriever_instance is None:
        _retriever_instance = SchemeRetriever()
    return _retriever_instance


def retrieve_schemes(query: str, k: int = 5) -> List[Dict[str, Any]]:
    """
    Public API: embed query and return top-k relevant schemes.

    Parameters
    ----------
    query : str   Natural-language search query from the farmer.
    k     : int   Number of schemes to return (default 5).

    Returns
    -------
    List of scheme dicts.
    """
    retriever = get_retriever()
    if retriever is None:
        return []
    return retriever.search(query, k=k)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    r = get_retriever()
    print(f"Collection size: {r.collection.count() if r and r.collection else 0}")
    results = retrieve_schemes("tractor subsidy for small farmers", k=3)
    for s in results:
        print(f"\n[{s['score']:.3f}] {s['name']}")
        print(f"  {s['description'][:120]}…")
