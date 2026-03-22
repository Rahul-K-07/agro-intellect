"""
rag/generator.py
----------------
TinyLlama-powered answer generation for scheme queries.
Uses Ollama's local REST API (http://localhost:11434).

Falls back to a structured rule-based summary when Ollama is unavailable.
"""

import logging
import json
from typing import List, Dict, Any

import requests

logger = logging.getLogger(__name__)

OLLAMA_BASE_URL = "http://localhost:11434"
LLM_MODEL = "tinyllama"
LLM_TIMEOUT = 45  # seconds


# ------------------------------------------------------------------
# Prompt builders
# ------------------------------------------------------------------

def _build_scheme_chat_prompt(query: str, schemes: List[Dict[str, Any]]) -> str:
    """Build the RAG prompt for a farmer question + retrieved schemes context."""
    scheme_context = ""
    for i, s in enumerate(schemes, 1):
        scheme_context += f"\n{i}. {s.get('name', 'Unknown Scheme')}\n"
        if s.get("description"):
            scheme_context += f"   Description: {s['description'][:300]}\n"
        if s.get("benefits"):
            scheme_context += f"   Benefits: {s['benefits'][:200]}\n"
        if s.get("eligibility"):
            scheme_context += f"   Eligibility: {s['eligibility'][:200]}\n"
        if s.get("level"):
            scheme_context += f"   Level: {s['level']}\n"

    prompt = f"""You are an agricultural advisor helping farmers in India discover government schemes.

A farmer asked the following question:
{query}

Here are the most relevant government schemes:
{scheme_context}

Explain the schemes clearly in simple language for the farmer.
Recommend the most useful scheme(s) and explain why.
Keep the answer concise (3-5 sentences), practical, and encouraging.

Answer:"""
    return prompt


def _build_explain_prompt(name: str, description: str, benefits: str) -> str:
    """Build a prompt to explain a single scheme in simple language."""
    return f"""Explain this agriculture government scheme in simple terms for a farmer who may not be very educated.

Scheme Name: {name}
Description: {description[:400]}
Benefits: {benefits[:300]}

Write a clear, friendly explanation in 3-4 sentences. Use simple words.

Explanation:"""


# ------------------------------------------------------------------
# Ollama call
# ------------------------------------------------------------------

def _call_ollama(prompt: str, max_tokens: int = 300) -> str:
    """Send a prompt to Ollama and return the generated text."""
    payload = {
        "model": LLM_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "num_predict": max_tokens,
            "temperature": 0.4,
            "top_p": 0.9,
            "stop": ["\n\n\n"],
        },
    }
    response = requests.post(
        f"{OLLAMA_BASE_URL}/api/generate",
        json=payload,
        timeout=LLM_TIMEOUT,
    )
    response.raise_for_status()
    data = response.json()
    return data.get("response", "").strip()


# ------------------------------------------------------------------
# Fallback (no Ollama)
# ------------------------------------------------------------------

def _fallback_scheme_answer(query: str, schemes: List[Dict[str, Any]]) -> str:
    """Return a structured text answer when Ollama is unavailable."""
    if not schemes:
        return (
            "No relevant government schemes were found for your query. "
            "Please try a different search term, or browse schemes by category."
        )

    lines = [
        f"Here are the top government schemes related to your query \"{query}\":\n"
    ]
    for i, s in enumerate(schemes[:3], 1):
        lines.append(f"{i}. **{s.get('name', 'Scheme')}**")
        if s.get("description"):
            lines.append(f"   {s['description'][:200]}")
        if s.get("benefits"):
            lines.append(f"   Benefits: {s['benefits'][:150]}")
        lines.append("")

    lines.append(
        "For detailed information and to apply, click the 'Apply' button on each scheme card. "
        "(TinyLlama AI advisor is offline — rule-based summary shown.)"
    )
    return "\n".join(lines)


def _fallback_explain(name: str, description: str, benefits: str) -> str:
    """Return a simple explanation when Ollama is unavailable."""
    return (
        f"The {name} scheme helps farmers by providing government support. "
        f"{description[:200] if description else ''} "
        f"{'Key benefits include: ' + benefits[:150] if benefits else ''} "
        "Contact your local agriculture department or visit the official website to apply."
    ).strip()


# ------------------------------------------------------------------
# Public API
# ------------------------------------------------------------------

def generate_scheme_answer(query: str, retrieved_schemes: List[Dict[str, Any]]) -> str:
    """
    Generate a natural-language answer for a farmer's scheme question.

    Parameters
    ----------
    query            : str   Farmer's question.
    retrieved_schemes: list  Top-k schemes from ChromaDB retriever.

    Returns
    -------
    str – AI-generated or fallback answer.
    """
    try:
        prompt = _build_scheme_chat_prompt(query, retrieved_schemes)
        answer = _call_ollama(prompt, max_tokens=300)
        return answer if answer else _fallback_scheme_answer(query, retrieved_schemes)
    except requests.exceptions.ConnectionError:
        logger.warning("Ollama not reachable — using fallback answer.")
        return _fallback_scheme_answer(query, retrieved_schemes)
    except Exception as e:
        logger.error(f"LLM generation error: {e}")
        return _fallback_scheme_answer(query, retrieved_schemes)


def explain_scheme(name: str, description: str, benefits: str) -> str:
    """
    Generate a simple 3-4 sentence explanation of one scheme for a farmer.

    Returns
    -------
    str – AI-generated or fallback explanation.
    """
    try:
        prompt = _build_explain_prompt(name, description, benefits)
        explanation = _call_ollama(prompt, max_tokens=200)
        return explanation if explanation else _fallback_explain(name, description, benefits)
    except requests.exceptions.ConnectionError:
        logger.warning("Ollama not reachable — using fallback explanation.")
        return _fallback_explain(name, description, benefits)
    except Exception as e:
        logger.error(f"Explain generation error: {e}")
        return _fallback_explain(name, description, benefits)
