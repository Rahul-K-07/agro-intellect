"""
services/fertilizer_recommender.py
===================================
Fertilizer recommendation using a trained RandomForest model.

The model is trained by train_fertilizer_model.py and expects
these feature columns (in order):
    Temparature, Humidity, Moisture, Soil Type (enc),
    Crop Type (enc), Nitrogen, Potassium, Phosphorous

Public API
----------
    recommend_fertilizers(crop, soil_data) -> List[str]
"""

from __future__ import annotations

import os
import logging
from typing import Any, Dict, List

import numpy as np

logger = logging.getLogger(__name__)

# ─── Model paths ──────────────────────────────────────────────────────────────
_BASE_DIR   = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_MODELS_DIR = os.path.join(_BASE_DIR, "models")

_MODEL_PATH      = os.path.join(_MODELS_DIR, "fertilizer_model.joblib")
_SOIL_ENC_PATH   = os.path.join(_MODELS_DIR, "fertilizer_soil_encoder.joblib")
_CROP_ENC_PATH   = os.path.join(_MODELS_DIR, "fertilizer_crop_encoder.joblib")
_LABEL_ENC_PATH  = os.path.join(_MODELS_DIR, "fertilizer_label_encoder.joblib")

# ─── Lazy-loaded model globals ────────────────────────────────────────────────
_model      = None
_soil_enc   = None
_crop_enc   = None
_label_enc  = None
_models_ok  = False


def _load_models() -> None:
    """Load all joblib artifacts from disk (called once on first use)."""
    global _model, _soil_enc, _crop_enc, _label_enc, _models_ok

    if _models_ok:
        return

    try:
        import joblib

        if not all(os.path.exists(p) for p in
                   [_MODEL_PATH, _SOIL_ENC_PATH, _CROP_ENC_PATH, _LABEL_ENC_PATH]):
            logger.warning(
                "Fertilizer model files not found in '%s'. "
                "Run train_fertilizer_model.py first.", _MODELS_DIR
            )
            return

        _model     = joblib.load(_MODEL_PATH)
        _soil_enc  = joblib.load(_SOIL_ENC_PATH)
        _crop_enc  = joblib.load(_CROP_ENC_PATH)
        _label_enc = joblib.load(_LABEL_ENC_PATH)
        _models_ok = True
        logger.info(
            "✅ Fertilizer model loaded. Fertilizer classes: %s",
            list(_label_enc.classes_),
        )
    except Exception as exc:
        logger.error("Failed to load fertilizer models: %s", exc)


def _encode_category(encoder: Any, value: str, default_idx: int = 0) -> int:
    """
    Safely encode a categorical value; fall back to ``default_idx`` on unknown.
    """
    try:
        return int(encoder.transform([value.strip()])[0])
    except ValueError:
        # Unknown category – use the most-common class (index 0 from training)
        logger.debug("Unknown category '%s', using default index %d.", value, default_idx)
        return default_idx


def recommend_fertilizers(crop: str, soil_data: Dict[str, Any]) -> List[str]:
    """
    Recommend fertilizers for a given crop and soil/environmental conditions.

    Parameters
    ----------
    crop : str
        Crop type (e.g. ``"Wheat"``, ``"Cotton"``, ``"Maize"``).
    soil_data : dict
        Keys accepted (case-insensitive, extras ignored):
            temperature  – float, °C (default 30)
            humidity     – float, %  (default 60)
            moisture     – float, %  (default 40)
            nitrogen     – float     (default 20)
            potassium    – float     (default 10)
            phosphorous  – float     (default 15)
            soil_type    – str       (default "Loamy")

    Returns
    -------
    List[str]
        Top-3 recommended fertilizer names (may contain duplicates deduped).

    Examples
    --------
    >>> recommend_fertilizers("Wheat", {"soil_type": "Loamy", "nitrogen": 20,
    ...     "potassium": 10, "phosphorous": 15, "humidity": 60,
    ...     "temperature": 28, "moisture": 40})
    ['Urea', 'DAP', '20-20']
    """
    _load_models()

    # ── Fallback when model is unavailable ────────────────────────────────────
    if not _models_ok:
        logger.warning("Fertilizer model not loaded – returning heuristic fallback.")
        return _heuristic_recommend(crop, soil_data)

    # ── Parse inputs ──────────────────────────────────────────────────────────
    # Normalise key access (accept "temperature" or "temp" etc.)
    sd = {k.lower().strip(): v for k, v in soil_data.items()}

    temperature  = float(sd.get("temperature", sd.get("temparature", 30)))
    humidity     = float(sd.get("humidity", 60))
    moisture     = float(sd.get("moisture", 40))
    nitrogen     = float(sd.get("nitrogen", 20))
    potassium    = float(sd.get("potassium", 10))
    phosphorous  = float(sd.get("phosphorous", sd.get("phosphorus", 15)))
    soil_type    = str(sd.get("soil_type", "Loamy")).strip()

    soil_enc_val = _encode_category(_soil_enc, soil_type)
    crop_enc_val = _encode_category(_crop_enc, crop.strip())

    # Feature order must match training:
    # Temparature, Humidity, Moisture, Soil Type Enc, Crop Type Enc,
    # Nitrogen, Potassium, Phosphorous
    features = np.array([[
        temperature,
        humidity,
        moisture,
        soil_enc_val,
        crop_enc_val,
        nitrogen,
        potassium,
        phosphorous,
    ]], dtype=np.float32)

    # ── Predict top-3 fertilizers via class probabilities ─────────────────────
    proba = _model.predict_proba(features)[0]  # shape: (n_classes,)
    top_indices = np.argsort(proba)[::-1][:5]  # top-5 indices

    seen: set = set()
    recommendations: List[str] = []
    for idx in top_indices:
        fertilizer = _label_enc.inverse_transform([idx])[0]
        if fertilizer not in seen:
            seen.add(fertilizer)
            recommendations.append(fertilizer)
        if len(recommendations) >= 3:
            break

    logger.info("Recommended fertilizers for %s: %s", crop, recommendations)
    return recommendations


# ─── Heuristic fallback (no model) ────────────────────────────────────────────
_HEURISTIC_MAP: Dict[str, List[str]] = {
    "wheat":       ["Urea", "DAP", "20-20"],
    "rice":        ["Urea", "10-26-26", "14-35-14"],
    "paddy":       ["Urea", "10-26-26", "17-17-17"],
    "maize":       ["Urea", "DAP", "17-17-17"],
    "cotton":      ["DAP", "14-35-14", "20-20"],
    "sugarcane":   ["Urea", "20-20", "28-28"],
    "tobacco":     ["DAP", "17-17-17", "20-20"],
    "barley":      ["Urea", "DAP", "17-17-17"],
    "millets":     ["20-20", "Urea", "28-28"],
    "pulses":      ["DAP", "20-20", "17-17-17"],
    "ground nuts": ["DAP", "17-17-17", "14-35-14"],
    "oil seeds":   ["DAP", "20-20", "14-35-14"],
    "tomato":      ["DAP", "Urea", "17-17-17"],
    "potato":      ["Urea", "DAP", "20-20"],
}

_DEFAULT_FERTILIZERS = ["Urea", "DAP", "17-17-17"]


def _heuristic_recommend(crop: str, soil_data: Dict[str, Any]) -> List[str]:
    """Simple lookup-based fallback when ML model is not available."""
    key = crop.strip().lower()
    return _HEURISTIC_MAP.get(key, _DEFAULT_FERTILIZERS).copy()
