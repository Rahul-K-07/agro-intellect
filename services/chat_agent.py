"""
services/chat_agent.py
=======================
Conversational AI agent powered by TinyLlama (via Ollama) that
understands natural-language farming queries, extracts intent &
parameters, and dispatches to the appropriate module.

Dependencies
------------
    ollama  – Python client for Ollama  (pip install ollama)
    Ollama  – must be running locally   (ollama serve)
    Model   – tinyllama pulled           (ollama pull tinyllama)

Public API
----------
    process_chat(user_message)          -> dict
    extract_intent(user_message)        -> dict   (intent + params only)
    process_chat_pipeline(user_message) -> dict   (full pipeline result)
"""

from __future__ import annotations

from curses import raw
import json
import logging
import re
from typing import Any, Dict, Optional

logger = logging.getLogger(__name__)

# ─── Supported intents ────────────────────────────────────────────────────────
INTENT_CROP_RECOMMENDATION       = "crop_recommendation"
INTENT_FERTILIZER_RECOMMENDATION = "fertilizer_recommendation"
INTENT_FIND_FERTILIZER_DEALS     = "find_fertilizer_deals"
INTENT_GENERAL_QUERY             = "general_query"

_OLLAMA_MODEL = "tinyllama"

# ─── System prompt ────────────────────────────────────────────────────────────
_SYSTEM_PROMPT ="""
You are a backend API that extracts structured data.

You MUST return ONLY a valid JSON object.
Do NOT include any explanation, text, or markdown.
Do NOT say anything before or after JSON.

STRICT FORMAT:
{"intent":"<intent>","params":{...}}

Allowed intents:
- crop_recommendation
- fertilizer_recommendation
- find_fertilizer_deals
- general_query

Rules:
1. ALWAYS return both "intent" and "params"
2. ALWAYS use DOUBLE quotes
3. NEVER include extra text
4. If unsure → use general_query

Schemas:

crop_recommendation:
{"intent":"crop_recommendation","params":{
"soil_type":"Loamy",
"season":"Kharif",
"temperature":28.0,
"humidity":70.0,
"rainfall":1200.0,
"ndvi":0.6
}}

fertilizer_recommendation:
{"intent":"fertilizer_recommendation","params":{
"crop":"Wheat",
"soil_type":"Loamy",
"nitrogen":20.0,
"potassium":10.0,
"phosphorous":15.0,
"temperature":28.0,
"humidity":65.0,
"moisture":40.0
}}

find_fertilizer_deals:
{"intent":"find_fertilizer_deals","params":{
"fertilizers":["Urea","DAP"],
"location":"India"
}}

general_query:
{"intent":"general_query","params":{
"question":"<user query>"
}}

IMPORTANT:
Return ONLY JSON. NO explanation.
""".strip()


# ─── Ollama client (HTTP REST – no ollama package needed) ─────────────────────
_OLLAMA_BASE_URL = "http://localhost:11434"


def _call_ollama(user_message: str) -> str:
    """
    Call TinyLlama via Ollama's native REST API (no 'ollama' Python package required).
    POST http://localhost:11434/api/chat  with stream=False.
    Raises RuntimeError if Ollama is unreachable or the model fails.
    """
    import requests  # always available (listed in requirements.txt)

    payload = {
        "model": _OLLAMA_MODEL,
        "stream": False,
        "messages": [
            {"role": "system", "content": _SYSTEM_PROMPT},
            {"role": "user",   "content": user_message},
        ],
    }
    try:
        resp = requests.post(
            f"{_OLLAMA_BASE_URL}/api/chat",
            json=payload,
            timeout=30,
        )
        resp.raise_for_status()
        data = resp.json()
        return data["message"]["content"].strip()
    except requests.exceptions.ConnectionError:
        raise RuntimeError(
            f"Cannot reach Ollama at {_OLLAMA_BASE_URL}. "
            f"Start it with 'ollama serve' and pull the model with "
            f"'ollama pull {_OLLAMA_MODEL}'. Falling back to rule-based AI."
        )
    except Exception as exc:
        raise RuntimeError(
            f"Ollama REST call failed (model={_OLLAMA_MODEL}): {exc}"
        )


# ─── JSON extraction helpers ──────────────────────────────────────────────────
#def _extract_json(text: str) -> Optional[dict]:
    """
    #Try to parse a JSON object from raw LLM output.
    #LLMs sometimes wrap JSON in markdown fences – this handles that.
    #"""
    # Remove markdown fences if present
    #text = re.sub(r"```(?:json)?\s*", "", text).strip()
#
    # Try to find the first {...} block
    #match = re.search(r"\{.*\}", text, re.DOTALL)
    #match = re.search(r"\{[\s\S]*?\}", text)
    #if match:
    #    try:
    #        return json.loads(match.group())
    #    except json.JSONDecodeError:
    #        pass

    # Final attempt on whole text
    #try:
    #    return json.loads(text)
    #except json.JSONDecodeError:
    #    return None
def _extract_json(text: str):
    import json
    import re

    # Remove markdown
    text = re.sub(r"```.*?```", "", text, flags=re.DOTALL)

    # Find JSON object
    match = re.search(r"\{[\s\S]*\}", text)
    if match:
        candidate = match.group()

        # Fix common LLM mistakes
        candidate = candidate.replace("'", '"')  # single → double quotes

        try:
            return json.loads(candidate)
        except:
            pass

    return None

def _rule_based_intent(user_message: str) -> dict:
    """
    Simple keyword-based intent extractor used as fallback when Ollama
    is unavailable or returns malformed JSON.
    """
    msg = user_message.lower()

    if any(kw in msg for kw in ["deal", "price", "cheap", "buy", "shop", "cost", "₹"]):
        # Extract fertilizer names from message via keywords
        fertilizers = []
        for fert in ["urea", "dap", "vermicompost", "npk", "20-20", "17-17-17", "14-35-14", "10-26-26", "28-28"]:
            if fert in msg:
                fertilizers.append(fert.upper() if len(fert) <= 4 else fert.title())
        if not fertilizers:
            fertilizers = ["Urea", "DAP"]

        # Extract location
        location = "India"
        loc_match = re.search(r"(?:near|in|at|from)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)", user_message)
        if loc_match:
            location = loc_match.group(1)

        return {
            "intent": INTENT_FIND_FERTILIZER_DEALS,
            "params": {"fertilizers": fertilizers, "location": location},
        }

    if any(kw in msg for kw in ["fertilizer", "fertiliser", "nutrient", "npk", "urea", "dap"]):
        # Extract crop name
        crop = "Wheat"
        for c in ["tomato", "wheat", "rice", "paddy", "maize", "cotton", "sugarcane",
                  "barley", "millets", "pulses", "ground nuts", "oil seeds"]:
            if c in msg:
                crop = c.title()
                break
        return {
            "intent": INTENT_FERTILIZER_RECOMMENDATION,
            "params": {
                "crop": crop,
                "soil_type": "Loamy",
                "nitrogen": 20.0,
                "potassium": 10.0,
                "phosphorous": 15.0,
                "temperature": 28.0,
                "humidity": 65.0,
                "moisture": 40.0,
            },
        }

    if any(kw in msg for kw in ["grow", "plant", "crop", "sow", "cultivat", "farm", "harvest"]):
        # Extract soil type
        soil = "Loamy"
        for s in ["clay", "loamy", "sandy", "black", "red", "alluvial", "laterite"]:
            if s in msg:
                soil = s.title()
                break
        return {
            "intent": INTENT_CROP_RECOMMENDATION,
            "params": {
                "soil_type": soil,
                "season": "Kharif",
                "temperature": 28.0,
                "humidity": 70.0,
                "rainfall": 1200.0,
                "ndvi": 0.6,
            },
        }

    return {
        "intent": INTENT_GENERAL_QUERY,
        "params": {"question": user_message},
    }


# ─── Intent extraction ────────────────────────────────────────────────────────
def extract_intent(user_message: str) -> dict:
    """
    Use TinyLlama to extract intent and parameters from a user message.
    Falls back to rule-based extraction on any error.

    Returns
    -------
    dict  with keys ``intent`` and ``params``.
    """
    try:
        raw = _call_ollama(user_message)
        logger.debug("Ollama raw response: %s", raw)
        parsed = _extract_json(raw)
        raw = _call_ollama(user_message)
        print("\n==== RAW OLLAMA OUTPUT ====\n", raw, "\n===========================\n")

        if parsed and "intent" in parsed and "params" in parsed:
            logger.info("Ollama intent: %s | params: %s", parsed["intent"], parsed["params"])
            return parsed

        logger.warning("Ollama returned malformed JSON; using rule-based fallback.")
    except RuntimeError as exc:
        logger.warning("Ollama unavailable: %s — using rule-based fallback.", exc)

    return _rule_based_intent(user_message)


# ─── Dispatch ─────────────────────────────────────────────────────────────────
def _dispatch(intent_data: dict) -> dict:
    """
    Route intent to the appropriate service module and format a response.
    """
    intent   = intent_data.get("intent", INTENT_GENERAL_QUERY)
    params   = intent_data.get("params", {})
    response: Dict[str, Any] = {"intent": intent, "params": params}

    if intent == INTENT_FERTILIZER_RECOMMENDATION:
        try:
            from services.fertilizer_recommender import recommend_fertilizers
            crop      = params.get("crop", "Wheat")
            soil_data = {k: v for k, v in params.items() if k != "crop"}
            fertilizers = recommend_fertilizers(crop, soil_data)
            response["result"] = {
                "crop": crop,
                "recommended_fertilizers": fertilizers,
            }
        except Exception as exc:
            logger.error("Fertilizer recommendation failed: %s", exc)
            response["error"] = str(exc)

    elif intent == INTENT_FIND_FERTILIZER_DEALS:
        try:
            from services.deal_finder_agent import find_best_deals
            fertilizers = params.get("fertilizers", ["Urea", "DAP"])
            location    = params.get("location", "India")
            deals = find_best_deals(fertilizers, location)
            response["result"] = {
                "fertilizers": fertilizers,
                "location": location,
                "deals": [d.to_dict() for d in deals],
            }
        except Exception as exc:
            logger.error("Deal finder failed: %s", exc)
            response["error"] = str(exc)

    elif intent == INTENT_CROP_RECOMMENDATION:
        response["result"] = {
            "message": (
                "Crop recommendation is available via the /predict endpoint. "
                "Please provide soil_type, season, temperature, humidity, "
                "rainfall, and ndvi to the /predict API."
            ),
            "params": params,
        }

    else:
        # General query – provide a helpful context-aware message
        response["result"] = {
            "message": (
                "I can help you with: crop recommendations, fertilizer recommendations, "
                "and finding the best fertilizer deals online. "
                "Try asking something like: 'What fertilizer should I use for wheat in loamy soil?' "
                "or 'Find cheapest DAP near Delhi'."
            ),
        }

    return response


# ─── Public API ───────────────────────────────────────────────────────────────
def process_chat(user_message: str) -> dict:
    """
    Main entry point: understand user message and return a structured response.

    Parameters
    ----------
    user_message : str
        Raw natural-language input from the user.

    Returns
    -------
    dict
        Keys: ``intent``, ``params``, ``result`` (and optionally ``error``).

    Examples
    --------
    >>> process_chat("What fertilizer should I use for tomatoes in loamy soil?")
    {'intent': 'fertilizer_recommendation', 'params': {...}, 'result': {...}}

    >>> process_chat("Find cheapest vermicompost near Delhi")
    {'intent': 'find_fertilizer_deals', ..., 'result': {'deals': [...]}}
    """
    logger.info("Processing chat: %s", user_message[:80])
    intent_data = extract_intent(user_message)
    return _dispatch(intent_data)


def process_chat_pipeline(user_message: str) -> dict:
    """
    Extended pipeline: if intent is fertilizer_recommendation,
    also runs the deal finder on the recommended fertilizers.

    Returns the same dict as ``process_chat`` but with an
    additional ``deals`` key when applicable.
    """
    result = process_chat(user_message)
    intent = result.get("intent")

    if (intent == INTENT_FERTILIZER_RECOMMENDATION
            and "result" in result
            and "error" not in result):

        fertilizers = result["result"].get("recommended_fertilizers", [])
        params      = result.get("params", {})
        location    = params.get("location", "India")

        if fertilizers:
            try:
                from services.deal_finder_agent import find_best_deals
                deals = find_best_deals(fertilizers, location)
                result["result"]["deals"] = [d.to_dict() for d in deals]
            except Exception as exc:
                logger.warning("Pipeline deal-finder step failed: %s", exc)
                result["result"]["deals"] = []

    return result
