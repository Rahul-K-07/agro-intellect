"""
chatbot/scheme_chatbot.py
-------------------------
Orchestrates the full RAG pipeline for the Government Scheme Advisor.

Pipeline:
    User query
        → rag.retriever.retrieve_schemes()  (embed + ChromaDB search)
        → rag.generator.generate_scheme_answer()  (TinyLlama via Ollama)
        → Return {answer, sources, schemes}
"""

import logging
import sys
import os

# Ensure project root is importable
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

from rag.retriever import retrieve_schemes
from rag.generator import generate_scheme_answer

logger = logging.getLogger(__name__)


def scheme_chatbot(query: str, k: int = 5) -> dict:
    """
    Full RAG pipeline: retrieve relevant schemes → generate AI answer.

    Parameters
    ----------
    query : str   Natural-language question from the farmer.
    k     : int   Number of schemes to retrieve (default 5).

    Returns
    -------
    dict with keys:
        answer  : str  – AI-generated answer in simple language
        sources : list – Names of schemes used as context
        schemes : list – Full scheme dicts returned by retriever
    """
    logger.info(f"Scheme chatbot query: {query!r}")

    # Step 1: Retrieve top-k relevant schemes
    schemes = retrieve_schemes(query, k=k)

    if not schemes:
        logger.warning("No schemes retrieved from vector store.")
        return {
            "answer": (
                "I could not find relevant government schemes for your query. "
                "Please try a different keyword or browse schemes using the filter options."
            ),
            "sources": [],
            "schemes": [],
        }

    # Step 2: Generate answer with TinyLlama
    answer = generate_scheme_answer(query, schemes)

    source_names = [s.get("name", "") for s in schemes if s.get("name")]

    return {
        "answer": answer,
        "sources": source_names,
        "schemes": schemes,
    }


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    # Quick smoke test
    test_queries = [
        "What subsidy schemes help with irrigation?",
        "Are there schemes for small farmers?",
        "How can I get subsidy for a tractor?",
        "What schemes support organic farming?",
    ]
    for q in test_queries:
        print(f"\n{'='*60}")
        print(f"Q: {q}")
        result = scheme_chatbot(q, k=3)
        print(f"A: {result['answer'][:300]}")
        print(f"Sources: {result['sources']}")
