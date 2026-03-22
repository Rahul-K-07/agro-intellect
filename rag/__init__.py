"""RAG pipeline for NicheAtlas Government Scheme Advisory System."""

from .scheme_loader import load_scheme_documents
from .retriever import get_retriever, retrieve_schemes
from .generator import generate_scheme_answer

__all__ = ["load_scheme_documents", "get_retriever", "retrieve_schemes", "generate_scheme_answer"]
