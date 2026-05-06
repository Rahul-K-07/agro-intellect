"""
rag/generator.py
----------------
TinyLlama-powered answer generation for scheme queries.
Uses Ollama's local REST API (http://localhost:11434).

Falls back to a structured rule-based summary when Ollama is unavailable.

Few-Shot Prompting:
    Loads schemes_example.json from the project root at startup.
    For each /schemes/assistant call, finds the top 2-3 most relevant
    reference examples using Jaccard keyword similarity and injects
    them into the prompt so TinyLlama learns realistic patterns.
"""

import logging
import json
import re
import pathlib
from typing import List, Dict, Any, Optional

import requests

logger = logging.getLogger(__name__)

# ------------------------------------------------------------------
# Few-shot reference examples (loaded once at module startup)
# ------------------------------------------------------------------

_EXAMPLES_PATH = pathlib.Path(__file__).parent.parent / "schemes_example.json"
_EXAMPLE_SCHEMES: List[Dict[str, Any]] = []
try:
    with open(_EXAMPLES_PATH, encoding="utf-8") as _f:
        _EXAMPLE_SCHEMES = json.load(_f)
    logger.info(
        "Loaded %d few-shot reference examples from schemes_example.json",
        len(_EXAMPLE_SCHEMES),
    )
except Exception as _e:
    logger.warning("Could not load schemes_example.json: %s", _e)

OLLAMA_BASE_URL = "http://localhost:11434"
LLM_MODEL = "tinyllama"
LLM_TIMEOUT = 45  # seconds


# ------------------------------------------------------------------
# Similarity helpers for few-shot example selection
# ------------------------------------------------------------------

def _keyword_similarity(text_a: str, text_b: str) -> float:
    """
    Compute Jaccard similarity between two texts based on word sets.
    Fast, zero-dependency — suitable for short scheme names/descriptions.
    """
    def _tokens(t: str):
        return set(re.sub(r"[^a-z0-9 ]", "", t.lower()).split())

    a, b = _tokens(text_a), _tokens(text_b)
    if not a and not b:
        return 0.0
    union = a | b
    return len(a & b) / len(union) if union else 0.0


def _find_similar_examples(
    scheme_name: str,
    description: str,
    top_k: int = 2,
) -> List[Dict[str, Any]]:
    """
    Find the top-k most relevant entries from _EXAMPLE_SCHEMES using
    keyword similarity against the active scheme name + description.
    Falls back to the first top_k examples when nothing scores > 0.
    """
    if not _EXAMPLE_SCHEMES:
        return []

    query_text = f"{scheme_name} {description}".strip()
    scored = []
    for ex in _EXAMPLE_SCHEMES:
        ex_text = f"{ex.get('scheme', '')} {ex.get('description', '')}"
        score = _keyword_similarity(query_text, ex_text)
        scored.append((score, ex))

    scored.sort(key=lambda x: x[0], reverse=True)
    top = [ex for score, ex in scored[:top_k] if score > 0]

    # If nothing scored > 0, use the first top_k examples as generic patterns
    if not top:
        top = [ex for _, ex in scored[:top_k]]

    return top


def _build_few_shot_block(examples: List[Dict[str, Any]]) -> str:
    """
    Format reference examples as a compact string for injection into the prompt.
    Keeps token count low by excluding keys with no value.
    """
    if not examples:
        return "(none)"

    lines = []
    for ex in examples:
        compact = {
            "scheme":      ex.get("scheme", ""),
            "eligibility": ex.get("eligibility", []),
            "documents":   ex.get("documents", []),
            "steps":       ex.get("steps", []),
        }
        lines.append(json.dumps(compact, separators=(",", ":")))
    return "\n".join(lines)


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
# Ollama callers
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

def _call_ollama_chat_json(system_msg: str, user_msg: str, max_tokens: int = 450) -> str:
    """
    Use Ollama /api/chat with system + user messages.

    For chat-tuned TinyLlama, /api/chat applies the correct ChatML template
    so the model reliably follows instructions. /api/generate bypasses the
    template and causes unreliable JSON adherence.
    """
    payload = {
        "model": LLM_MODEL,
        "stream": False,
        "messages": [
            {"role": "system", "content": system_msg},
            {"role": "user",   "content": user_msg},
        ],
        "options": {
            "num_predict":    max_tokens,
            "temperature":    0.1,
            "top_p":          0.80,
            "repeat_penalty": 1.15,
            "stop": ["\n\nUser:", "\n\n###", "\n\nNote:", "Response:\n", "\n\nExplanation:"],
        },
    }
    response = requests.post(
        f"{OLLAMA_BASE_URL}/api/chat",
        json=payload,
        timeout=LLM_TIMEOUT,
    )
    response.raise_for_status()
    data = response.json()
    content = (
        data.get("message", {}).get("content")
        or data.get("response", "")
    )
    return content.strip()


def _call_ollama_json(prompt: str, max_tokens: int = 450) -> str:
    """Fallback JSON caller via /api/generate (for non-chat models)."""
    payload = {
        "model": LLM_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "num_predict":    max_tokens,
            "temperature":    0.15,
            "top_p":          0.85,
            "repeat_penalty": 1.1,
            "stop": ["User:", "###", "\n\n\n", "Note:", "Explanation:"],
        },
    }
    response = requests.post(
        f"{OLLAMA_BASE_URL}/api/generate",
        json=payload,
        timeout=LLM_TIMEOUT,
    )
    response.raise_for_status()
    return response.json().get("response", "").strip()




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


# ------------------------------------------------------------------
# Crop Description Generator (grounded, no hallucination)
# ------------------------------------------------------------------

def _build_crop_description_prompt(
    scientific_name: str,
    common_name: str,
    growth_form: str,
    stress_tolerance: str,
    season: str,
    soil_type: str,
    rainfall: str,
    ndvi: str,
    land_cover: str,
    is_vegetable: bool,
    is_fruit: bool,
    is_medicinal: bool,
    is_commercial: bool,
) -> str:
    """Build a strictly grounded prompt for crop description."""
    # Build category string from boolean flags
    categories = []
    if is_vegetable: categories.append("vegetable")
    if is_fruit: categories.append("fruit")
    if is_medicinal: categories.append("medicinal plant")
    if is_commercial: categories.append("commercial crop")
    category_str = ", ".join(categories) if categories else "general crop"

    return f"""You are an agricultural expert writing factual crop profiles for Kerala, India.
Using ONLY the data provided below, write a 2-3 sentence description of this crop.

Rules:
- Use ONLY the facts provided. Do NOT invent any numbers, yields, prices, or statistics.
- Do NOT mention any URLs, schemes, or government programs.
- If a field is missing or empty, skip it silently.
- Keep language simple and factual. No marketing language.
- Write in present tense.

Crop Data:
  Scientific Name : {scientific_name or 'Unknown'}
  Common Name     : {common_name or scientific_name or 'Unknown'}
  Category        : {category_str}
  Growth Form     : {growth_form or 'Not specified'}
  Season          : {season or 'Not specified'}
  Soil Type       : {soil_type or 'Not specified'}
  Rainfall Need   : {rainfall or 'Not specified'} mm
  Stress Tolerance: {stress_tolerance or 'Not specified'}
  Typical NDVI    : {ndvi or 'Not specified'}
  Land Cover      : {land_cover or 'Not specified'}

Write only the description, nothing else:"""


def _fallback_crop_description(
    common_name: str,
    scientific_name: str,
    growth_form: str,
    season: str,
    soil_type: str,
    stress_tolerance: str,
    is_medicinal: bool,
    is_commercial: bool,
) -> str:
    """Rule-based fallback when Ollama is unavailable."""
    parts = []
    name = common_name or scientific_name or "This crop"

    # Opening sentence
    if growth_form:
        parts.append(f"{name} is a {growth_form.split(',')[0].strip().lower()} grown in Kerala.")
    else:
        parts.append(f"{name} is a crop cultivated in Kerala.")

    # Growing conditions
    cond_parts = []
    if season:
        cond_parts.append(f"grown during {season.strip()}")
    if soil_type:
        cond_parts.append(f"thrives in {soil_type.split(',')[0].strip().lower()} soil")
    if stress_tolerance:
        first_stress = stress_tolerance.split(",")[0].strip().lower()
        cond_parts.append(f"shows tolerance to {first_stress}")
    if cond_parts:
        parts.append("It is " + ", ".join(cond_parts) + ".")

    # Uses
    uses = []
    if is_medicinal: uses.append("medicinal")
    if is_commercial: uses.append("commercial")
    if uses:
        parts.append(f"It has {' and '.join(uses)} value.")

    return " ".join(parts)


def generate_crop_description(
    scientific_name: str,
    common_name: str,
    growth_form: str = "",
    stress_tolerance: str = "",
    season: str = "",
    soil_type: str = "",
    rainfall: str = "",
    ndvi: str = "",
    land_cover: str = "",
    is_vegetable: bool = False,
    is_fruit: bool = False,
    is_medicinal: bool = False,
    is_commercial: bool = False,
) -> str:
    """
    Generate a grounded 2-3 sentence crop description using TinyLlama.
    All facts come from the Kerala crop dataset — no hallucination.

    Returns
    -------
    str – AI-generated or rule-based fallback description.
    """
    try:
        prompt = _build_crop_description_prompt(
            scientific_name=scientific_name,
            common_name=common_name,
            growth_form=growth_form,
            stress_tolerance=stress_tolerance,
            season=season,
            soil_type=soil_type,
            rainfall=rainfall,
            ndvi=ndvi,
            land_cover=land_cover,
            is_vegetable=is_vegetable,
            is_fruit=is_fruit,
            is_medicinal=is_medicinal,
            is_commercial=is_commercial,
        )
        text = _call_ollama(prompt, max_tokens=150)
        if not text:
            raise ValueError("Empty response from Ollama")
        # Sanity: strip anything after 3rd sentence to keep it tight
        sentences = re.split(r'(?<=[.!?])\s+', text.strip())
        return " ".join(sentences[:3]).strip()
    except requests.exceptions.ConnectionError:
        logger.warning("Ollama not reachable — using crop description fallback.")
        return _fallback_crop_description(
            common_name, scientific_name, growth_form, season,
            soil_type, stress_tolerance, is_medicinal, is_commercial,
        )
    except Exception as exc:
        logger.error(f"Crop description error: {exc}")
        return _fallback_crop_description(
            common_name, scientific_name, growth_form, season,
            soil_type, stress_tolerance, is_medicinal, is_commercial,
        )


# ------------------------------------------------------------------
# Scheme Assistant Chat (memory + structured JSON response)
# ------------------------------------------------------------------

def _build_assistant_prompt(
    scheme_name: str,
    description: str,
    user_query: str,
    chat_memory: List[Dict[str, str]],
    similar_examples: Optional[List[Dict[str, Any]]] = None,
) -> str:
    """
    Build a TinyLlama-optimised few-shot prompt for the scheme assistant.

    Design decisions:
    - Prompt is kept under ~350 tokens so TinyLlama's 2048-token context
      has plenty of room for the JSON output.
    - Alpaca-style ### headers give TinyLlama clear structural cues.
    - JSON output is PRIMED with the opening '{\"summary\":\"' so the model
      continues filling in the values rather than explaining or wrapping.
    - Only 1-2 examples (most relevant) are injected to save tokens.
    - Focus hint expressed as a single short sentence, not a rule list.
    """
    # --- Memory: last 2 turns only, heavily truncated ---
    memory_lines = []
    if chat_memory:
        for msg in chat_memory[-2:]:
            role = "U" if msg.get("role") == "user" else "A"
            content = (msg.get("content") or "")[:120].replace("\n", " ")
            memory_lines.append(f"{role}: {content}")
    memory_text = "\n".join(memory_lines) if memory_lines else "None"

    # --- Few-shot: compact single-line examples ---
    few_shot_block = _build_few_shot_block(similar_examples or [])

    # --- Focus hint: one short phrase ---
    q_lower = user_query.lower()
    if "document" in q_lower:
        focus = "List documents needed."
    elif "eligib" in q_lower:
        focus = "List eligibility criteria."
    elif "step" in q_lower or "apply" in q_lower or "how" in q_lower:
        focus = "List application steps."
    else:
        focus = "Give balanced details."

    # Truncate to keep total prompt compact
    sname = scheme_name[:80]
    desc  = description[:200]

    # The prompt primes with '{"summary":"' so TinyLlama completes the JSON.
    # scheme_assistant_chat() prepends this prefix before parsing.
    prompt = f"""### Instruction
You are an Indian agriculture scheme advisor.
Reply ONLY with a JSON object. No explanation. No markdown.

### Examples
{few_shot_block}

### Context
{memory_text}

### Task
Scheme: {sname}
Desc: {desc}
Query: {user_query}
Hint: {focus}

### Response
{{"summary":\""""
    return prompt


# Fallback defaults — used when LLM returns empty arrays
_FALLBACK_DOCUMENTS  = ["Aadhaar Card", "Bank Passbook"]
_FALLBACK_ELIGIBILITY = ["Registered applicant"]
_FALLBACK_STEPS       = ["Visit official department portal", "Submit application"]



def _extract_string_from_value(v: object, depth: int = 0) -> str:
    """
    Recursively extract a human-readable string from any JSON value.
    Used when an LLM returns nested objects/lists inside array fields.
    """
    if depth > 4:
        return ""  # safety ceiling
    if isinstance(v, str):
        return v.strip()
    if isinstance(v, (int, float, bool)):
        return str(v)
    if isinstance(v, list):
        parts = [_extract_string_from_value(x, depth + 1) for x in v]
        return ", ".join(p for p in parts if p)
    if isinstance(v, dict):
        # Priority: well-known semantic keys first
        for key in ("name", "title", "criteria", "step", "document", "item",
                    "text", "value", "label", "description", "requirement"):
            if key in v and isinstance(v[key], str) and v[key].strip():
                # Also append sub-keys for richer output
                sub = v[key].strip()
                extras = []
                for k2, v2 in v.items():
                    if k2 != key and isinstance(v2, str) and v2.strip():
                        extras.append(v2.strip())
                if extras:
                    return sub + " – " + "; ".join(extras[:2])
                return sub
        # No semantic key: join all non-empty string values
        parts = []
        for k, val2 in v.items():
            if k in ("id", "index"):
                continue
            s = _extract_string_from_value(val2, depth + 1)
            if s:
                parts.append(s)
        if parts:
            return "; ".join(parts)
        # Last resort: readable key names
        return "; ".join(
            k.replace("_", " ").title()
            for k in v.keys()
            if k not in ("id", "index")
        )
    return ""


def _flatten_str_list(val: object) -> list:
    """
    Normalise an LLM array field to a flat List[str].

    Handles every TinyLlama failure mode:
      • List[str]           → passthrough
      • List[List[str]]     → flatten one level
      • List[Dict]          → deep-extract readable string from each dict
      • Dict (not list)     → extract key names as items
      • Any deep nesting    → recursive extraction via _extract_string_from_value
    """
    if isinstance(val, dict):
        # Top-level dict: use key names as items
        return [
            k.replace("_", " ").title()
            for k in val.keys()
            if k not in ("id", "index")
        ]
    if not isinstance(val, list):
        return []
    result: list = []
    for item in val:
        if item is None:
            continue
        s = _extract_string_from_value(item)
        if s:
            result.append(s)
    return result


def _apply_array_defaults(parsed: Dict) -> Dict:
    """Ensure no field in the assistant response is empty or a list-of-lists."""
    for key in ("eligibility", "documents", "steps"):
        parsed[key] = _flatten_str_list(parsed.get(key, []))
    if not parsed.get("eligibility"):
        parsed["eligibility"] = _FALLBACK_ELIGIBILITY
    if not parsed.get("documents"):
        parsed["documents"]   = _FALLBACK_DOCUMENTS
    if not parsed.get("steps"):
        parsed["steps"]       = _FALLBACK_STEPS
    return parsed



def _extract_json_from_text(text: str) -> Optional[Dict]:
    """
    Aggressively extract a JSON object from LLM output.

    Handles common TinyLlama failure modes in escalating order:
      1. Direct parse           – model returned pure JSON (ideal)
      2. Fence strip            – ```json ... ``` markdown wrapper
      3. Balanced-brace scan    – preamble text before the JSON
      4. Trailing-comma strip   – common TinyLlama artifact
      5. Truncation repair      – model ran out of tokens mid-JSON
    """
    if not text:
        return None

    # Strategy 1 – direct parse (best case)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Strategy 2 – strip markdown code fences then try again
    cleaned = re.sub(r"```(?:json)?\s*", "", text)
    cleaned = re.sub(r"```\s*$", "", cleaned).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Strategy 3 – find the FIRST '{' and extract a balanced {...} block
    brace_start = cleaned.find("{")
    if brace_start != -1:
        candidate = cleaned[brace_start:]
        depth, end_idx = 0, -1
        in_string, escape_next = False, False
        for i, ch in enumerate(candidate):
            if escape_next:
                escape_next = False
                continue
            if ch == "\\" and in_string:
                escape_next = True
                continue
            if ch == '"':
                in_string = not in_string
            if not in_string:
                if ch == "{":
                    depth += 1
                elif ch == "}":
                    depth -= 1
                    if depth == 0:
                        end_idx = i
                        break

        if end_idx != -1:
            json_str = candidate[: end_idx + 1]
            # Strategy 4 – strip trailing commas before ] or }
            json_str = re.sub(r",\s*([}\]])", r"\1", json_str)
            try:
                return json.loads(json_str)
            except json.JSONDecodeError:
                pass

        # Strategy 5 – truncation repair
        # Model hit max_tokens mid-JSON; attempt to close open arrays/objects
        truncated = candidate
        # Fix odd number of unescaped quotes (broken mid-string)
        unescaped_quotes = len(re.findall(r'(?<!\\)"', truncated))
        if unescaped_quotes % 2 == 1:
            truncated += '"'
        # Strip trailing comma that often precedes the truncation point
        truncated = re.sub(r",\s*$", "", truncated.rstrip())
        # Close unclosed arrays then objects
        open_arrays  = truncated.count("[") - truncated.count("]")
        open_objects = truncated.count("{") - truncated.count("}")
        if open_arrays > 0:
            truncated += "]" * open_arrays
        if open_objects > 0:
            truncated += "}" * open_objects
        # Final trailing-comma strip after patching
        truncated = re.sub(r",\s*([}\]])", r"\1", truncated)
        try:
            result = json.loads(truncated)
            logger.debug("_extract_json_from_text: repaired truncated JSON")
            return result
        except json.JSONDecodeError:
            pass

    logger.debug(
        "_extract_json_from_text: all strategies failed. text[:200]=%s", text[:200]
    )
    return None


def _fallback_assistant_response(
    scheme_name: str, description: str, user_query: str
) -> Dict:
    """Structured fallback when Ollama is unavailable."""
    query_lower = user_query.lower()
    base = {
        "summary": (
            f"{scheme_name} is a government initiative that provides financial and technical "
            f"support to eligible farmers. {description[:200] if description else ''}"
        ).strip(),
        "eligibility": [
            "Indian citizens who are farmers or agricultural workers",
            "Must possess valid land records or lease agreement",
            "Income must be within scheme-specified limits",
        ],
        "documents": [
            "Aadhaar card (identity proof)",
            "Land ownership or lease documents",
            "Bank passbook / account details",
            "Passport-size photographs",
        ],
        "steps": [
            "Visit your nearest Common Service Centre (CSC) or agriculture department office",
            "Fill the application form with personal and land details",
            "Submit required documents for verification",
            "Track application status through the official portal",
        ],
        "apply_link": "",
    }

    # Focused responses based on query intent
    if "document" in query_lower:
        base["summary"] = f"Here are the typical documents required for {scheme_name}."
    elif "eligib" in query_lower:
        base["summary"] = f"Eligibility criteria for {scheme_name}."
    elif "step" in query_lower or "apply" in query_lower or "how" in query_lower:
        base["summary"] = f"How to apply for {scheme_name}."

    return base


def scheme_assistant_chat(
    scheme_name: str,
    description: str,
    user_query: str,
    chat_memory: Optional[List[Dict[str, str]]] = None,
) -> Dict:
    """
    Memory-aware scheme assistant that returns a structured JSON dict.

    Improvements over v1:
    - Finds top 2-3 similar examples from schemes_example.json via keyword
      similarity and injects them as few-shot context into the TinyLlama prompt.
    - Applies fallback defaults for any empty arrays in the LLM response.

    Parameters
    ----------
    scheme_name  : str   Name of the active scheme.
    description  : str   Scheme description.
    user_query   : str   Current user question.
    chat_memory  : list  Last 2-3 messages [{role, content}, ...]. Optional.

    Returns
    -------
    dict with keys: summary, eligibility, documents, steps, apply_link
    """
    memory = chat_memory or []

    # Step 1: Find the 2 most relevant reference examples via keyword similarity
    similar_examples = _find_similar_examples(scheme_name, description, top_k=2)
    logger.info(
        "scheme_assistant_chat: using %d reference example(s) for '%s'",
        len(similar_examples),
        scheme_name,
    )

    # Step 2: Build system and user messages for /api/chat
    few_shot_block = _build_few_shot_block(similar_examples)

    # Focus hint from query
    q_lower = user_query.lower()
    if "document" in q_lower:
        focus = "Focus on listing the documents required."
    elif "eligib" in q_lower:
        focus = "Focus on listing eligibility criteria."
    elif "step" in q_lower or "apply" in q_lower or "how" in q_lower:
        focus = "Focus on listing the application steps."
    else:
        focus = "Provide summary, eligibility, documents and steps."

    # Memory (last 2 turns, compact)
    mem_lines = []
    for msg in memory[-2:]:
        role = "User" if msg.get("role") == "user" else "Assistant"
        content = (msg.get("content") or "")[:100].replace("\n", " ")
        mem_lines.append(f"{role}: {content}")
    mem_text = "\n".join(mem_lines) if mem_lines else ""

    system_msg = (
        "You are a JSON-only API for Indian government agriculture schemes. "
        "Start your response immediately with '{' — no preamble, no 'Response:', no markdown fences. "
        "Output ONLY a single valid JSON object. "
        "Required keys: summary (string), eligibility (array of strings), "
        "documents (array of strings), steps (array of strings), apply_link (string). "
        "CRITICAL: Every item in eligibility, documents, and steps MUST be a plain string. "
        "NEVER use objects or dicts inside those arrays. "
        "BAD example — NEVER do this: \"eligibility\":[{\"name\":\"Farmer\",\"income\":\"low\"}] "
        "GOOD example: \"eligibility\":[\"Small and marginal farmers\",\"Valid Aadhaar required\"] "
        "Minimum 2 plain string items per array. Leave apply_link empty string if unknown."
    )

    user_msg = (
        f"Scheme: {scheme_name[:80]}\n"
        f"Description: {description[:200]}\n"
        f"Query: {user_query}\n"
        f"Hint: {focus}\n"
    )
    if mem_text:
        user_msg += f"Context:\n{mem_text}\n"
    if few_shot_block and few_shot_block != "(none)":
        user_msg += f"\nReference examples (follow this EXACT format):\n{few_shot_block}\n"
    user_msg += (
        '\nOutput ONLY this JSON (arrays must contain plain strings, not objects):\n'
        '{"summary":"One sentence scheme summary.",'
        '"eligibility":["Plain string condition one.","Plain string condition two."],'
        '"documents":["Aadhaar Card","Land Records","Bank Passbook"],'
        '"steps":["First step.","Second step.","Third step."],'
        '"apply_link":""}'
    )

    def _parse_and_normalise(raw: str) -> Optional[Dict]:
        if not raw:
            return None
        parsed = _extract_json_from_text(raw)
        # Unwrap if TinyLlama returned a JSON array instead of an object
        if isinstance(parsed, list):
            _EXPECTED = {"summary", "eligibility", "documents", "steps"}
            for item in parsed:
                if isinstance(item, dict) and _EXPECTED & item.keys():
                    parsed = item
                    logger.warning(
                        "_parse_and_normalise: unwrapped List response, took first matching dict"
                    )
                    break
            else:
                parsed = None  # no usable dict found in the list
        if parsed and isinstance(parsed, dict):
            result = {
                "summary":     parsed.get("summary", ""),
                "eligibility": parsed.get("eligibility", []),
                "documents":   parsed.get("documents", []),
                "steps":       parsed.get("steps", []),
                "apply_link":  parsed.get("apply_link", ""),
            }
            return _apply_array_defaults(result)
        return None

    try:
        # Step 3: Try /api/chat first (respects chat template — most reliable)
        raw = _call_ollama_chat_json(system_msg, user_msg, max_tokens=450)
        logger.debug("Assistant chat-API output: %s", raw)
        result = _parse_and_normalise(raw)
        if result:
            return result

        # Step 4: Fallback — /api/generate with primed prompt
        logger.warning(
            "scheme_assistant_chat: /api/chat parse failed, trying /api/generate. "
            "raw[:200]=%s", raw[:200]
        )
        prompt = _build_assistant_prompt(
            scheme_name, description, user_query, memory,
            similar_examples=similar_examples,
        )
        raw2 = _call_ollama_json(prompt, max_tokens=450)
        logger.debug("Assistant generate-API output: %s", raw2)

        # Prepend primer if needed
        parse_input = raw2
        if raw2 and not raw2.lstrip().startswith("{"):
            parse_input = '{"summary":"' + raw2

        result2 = _parse_and_normalise(parse_input)
        if result2:
            return result2

        logger.warning(
            "scheme_assistant_chat: both API strategies failed. "
            "Using structured fallback."
        )
        return _fallback_assistant_response(scheme_name, description, user_query)

    except requests.exceptions.ConnectionError:
        logger.warning("Ollama not reachable — using assistant fallback.")
        return _fallback_assistant_response(scheme_name, description, user_query)
    except Exception as exc:
        logger.error("scheme_assistant_chat error: %s", exc)
        return _fallback_assistant_response(scheme_name, description, user_query)

