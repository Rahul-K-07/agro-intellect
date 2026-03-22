"""
services/ensemble_predictor.py
================================
Best-model prediction module for NicheAtlas crop recommendation.

Uses TabNet — the highest-accuracy model in the suite — as the sole predictor.
TabNet is only ~1.4 MB on disk and loads in under a second, making it ideal
for resource-constrained environments.

Previous strategy: probability averaging across 5 models (~535 MB total).
Current strategy : single TabNet model (~1.4 MB).

Public API
----------
    ensemble_prediction(input_dict)            -> dict
    get_top_k_recommendations(input_dict, k)   -> list[dict]

Integration
-----------
    Works with Flask, FastAPI, or Streamlit. Accepts a plain Python
    dictionary of environmental inputs and returns structured predictions.

Performance
-----------
    TabNet is lazy-loaded once on first call (no retraining).
    Typical inference time: < 50 ms.
"""

from __future__ import annotations

import os
import logging
import time
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

# ─── Project root (one level above services/) ─────────────────────────────────
_BASE_DIR    = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # d:\Mainnn\agro-intellect
_PARENT_DIR  = os.path.dirname(_BASE_DIR)                                    # d:\Mainnn


def _find_file(filename: str) -> str:
    """
    Search for a joblib file in the project dir first, then the parent dir.
    Returns the first path where the file exists, or the project-dir path as
    a fallback (so callers can report a meaningful missing-file error).
    """
    for directory in (_BASE_DIR, _PARENT_DIR):
        candidate = os.path.join(directory, filename)
        if os.path.exists(candidate):
            return candidate
    return os.path.join(_BASE_DIR, filename)  # fallback (will trigger error later)


# ─── Model file paths ─────────────────────────────────────────────────────────
# ─── Model file path ─────────────────────────────────────────────────────────
# TabNet: highest accuracy, ~1.4 MB — replaces the old 5-model (~535 MB) ensemble
_TABNET_PATH: str          = _find_file("plant_recommendation_tabnet.joblib")
_LABEL_ENCODER_PATH        = _find_file("plant_label_encoder.joblib")
_CROP_MAPPING_PATH         = _find_file("plant_to_common_mapping.joblib")

# ─── Categorical encoding maps (must match training-time encoding) ─────────────
SOIL_TYPE_MAP: Dict[str, int] = {
    "Loamy": 0, "Sandy loam": 1, "Clay": 2, "Red loam": 3,
    "Alluvial": 4, "Black cotton": 5, "Laterite": 6, "Sandy": 7,
}
LAND_COVER_MAP: Dict[str, int] = {
    "Agriculture": 0, "Forest": 1, "Shrubland": 2, "Grassland": 3,
    "Wetland": 4, "Urban": 5, "Barren": 6,
}
SEASON_MAP: Dict[str, int] = {
    "Kharif": 0, "Rabi": 1, "Zaid": 2, "Whole Year": 3, "Perennial": 4,
}

# ─── Feature column order (must match model training order) ───────────────────
FEATURE_COLUMNS: List[str] = [
    "AvgTemp",    # 0  temperature
    "Rainfall",   # 1
    "Humidity",   # 2
    "pH",         # 3
    "Elevation",  # 4
    "Solar",      # 5  solar_radiation
    "NDVI",       # 6
    "SoilType",   # 7  encoded integer
    "LandCover",  # 8  encoded integer
    "Season",     # 9  encoded integer
]

# ─── Lazy-loaded globals ──────────────────────────────────────────────────────
_models: Dict[str, Any] = {}          # name → loaded model object
_label_encoder: Optional[Any] = None
_crop_mapping:  Dict[str, str] = {}
_models_ok: bool = False


# =============================================================================
# 1. load_models()
# =============================================================================

def load_models() -> bool:
    """
    Load the TabNet model artefact from disk exactly once.

    Returns
    -------
    bool
        True if TabNet loaded successfully, False otherwise.

    Notes
    -----
    Subsequent calls are no-ops (returns True immediately if already loaded).
    TabNet is ~1.4 MB so this is nearly instantaneous.
    """
    global _models, _label_encoder, _crop_mapping, _models_ok

    if _models_ok:
        return True

    try:
        import joblib

        # ── Label encoder & crop name map ────────────────────────────────────
        if not os.path.exists(_LABEL_ENCODER_PATH):
            logger.error("Label encoder not found at: %s", _LABEL_ENCODER_PATH)
            return False
        _label_encoder = joblib.load(_LABEL_ENCODER_PATH)
        logger.info("✅ Label encoder loaded. Classes: %d", len(_label_encoder.classes_))

        if os.path.exists(_CROP_MAPPING_PATH):
            _crop_mapping = joblib.load(_CROP_MAPPING_PATH)
            logger.info("✅ Crop name mapping loaded. Entries: %d", len(_crop_mapping))

        # ── TabNet (highest-accuracy model) ──────────────────────────────────
        if not os.path.exists(_TABNET_PATH):
            logger.error("TabNet model not found at: %s", _TABNET_PATH)
            return False

        t0 = time.time()
        _models["tabnet"] = joblib.load(_TABNET_PATH)
        elapsed = time.time() - t0
        logger.info("✅ TabNet loaded in %.2fs (~1.4 MB, highest-accuracy model)", elapsed)

        _models_ok = True
        return True

    except Exception as exc:
        logger.error("Failed to load TabNet model: %s", exc, exc_info=True)
        return False


# =============================================================================
# 2. preprocess_input()
# =============================================================================

def preprocess_input(input_dict: Dict[str, Any]) -> pd.DataFrame:
    """
    Convert a raw input dictionary into a model-ready single-row DataFrame.

    The function normalises key names (case-insensitive, underscore-tolerant),
    encodes the three categorical features, and enforces the correct column
    order expected by all trained models.

    Parameters
    ----------
    input_dict : dict
        Accepted keys (all case-insensitive):
            AvgTemp / temperature    – float, °C        (default 28.0)
            Rainfall                 – float, mm/year   (default 1200.0)
            Humidity                 – float, %          (default 70.0)
            pH / ph                  – float             (default 6.5)
            Elevation                – float, m          (default 300.0)
            Solar / solar_radiation  – float, MJ/m²/day (default 5.5)
            NDVI / ndvi              – float [0, 1]      (default 0.6)
            SoilType / soil_type     – str               (default "Loamy")
            LandCover / land_cover   – str               (default "Agriculture")
            Season / season          – str               (default "Kharif")

    Returns
    -------
    pd.DataFrame
        Shape (1, 10) with columns matching FEATURE_COLUMNS and dtype float32.
    """
    d = {k.lower().replace(" ", "_"): v for k, v in input_dict.items()}

    # ── Numeric features ──────────────────────────────────────────────────────
    avg_temp  = float(d.get("avgtemp",   d.get("temperature",    28.0)))
    rainfall  = float(d.get("rainfall",  1200.0))
    humidity  = float(d.get("humidity",  70.0))
    ph        = float(d.get("ph",        6.5))
    elevation = float(d.get("elevation", 300.0))
    solar     = float(d.get("solar",     d.get("solar_radiation", 5.5)))
    ndvi      = float(d.get("ndvi",      0.6))

    # ── Categorical features → integer encoding ───────────────────────────────
    soil_type_str  = str(d.get("soiltype",  d.get("soil_type",  "Loamy")))
    land_cover_str = str(d.get("landcover", d.get("land_cover", "Agriculture")))
    season_str     = str(d.get("season",    "Kharif"))

    soil_type  = SOIL_TYPE_MAP.get(soil_type_str,  0)
    land_cover = LAND_COVER_MAP.get(land_cover_str, 0)
    season     = SEASON_MAP.get(season_str,          0)

    row = [avg_temp, rainfall, humidity, ph, elevation, solar, ndvi,
           soil_type, land_cover, season]

    df = pd.DataFrame([row], columns=FEATURE_COLUMNS)
    df = df.astype(np.float32)
    return df


# =============================================================================
# 3. predict_with_models()
# =============================================================================

def predict_with_models(X_df: pd.DataFrame) -> List[np.ndarray]:
    """
    Run ``predict_proba`` on the loaded TabNet model.

    Parameters
    ----------
    X_df : pd.DataFrame
        Preprocessed feature frame from `preprocess_input()`, shape (1, 10).

    Returns
    -------
    list of np.ndarray
        Single-element list containing TabNet's probability array, shape (n_classes,).

    Raises
    ------
    RuntimeError
        If `load_models()` has not been called or returned False.
    """
    if not _models_ok or _label_encoder is None:
        raise RuntimeError(
            "TabNet model not loaded. Call load_models() before predict_with_models()."
        )

    n_classes = len(_label_encoder.classes_)
    X_np = X_df.to_numpy(dtype=np.float32)
    proba_list: List[np.ndarray] = []

    mdl = _models.get("tabnet")
    if mdl is None:
        raise RuntimeError("TabNet model object missing from cache.")

    try:
        raw_proba = mdl.predict_proba(X_np)[0]   # shape: (n_classes,)

        if len(raw_proba) == n_classes:
            aligned = raw_proba.astype(np.float64)
        else:
            aligned = np.zeros(n_classes, dtype=np.float64)
            model_classes = getattr(mdl, "classes_", np.arange(len(raw_proba)))
            for local_idx, cls_idx in enumerate(model_classes):
                if int(cls_idx) < n_classes:
                    aligned[int(cls_idx)] = raw_proba[local_idx]

        proba_list.append(aligned)
        logger.debug("TabNet probabilities: max=%.4f", aligned.max())

    except Exception as exc:
        logger.warning("TabNet predict_proba failed: %s", exc)

    return proba_list


# =============================================================================
# 4. ensemble_prediction()
# =============================================================================

def ensemble_prediction(input_dict: Dict[str, Any]) -> Dict[str, Any]:
    """
    Full ensemble inference for a single set of environmental inputs.

    Strategy: probability averaging.
        1. Preprocess input into a feature DataFrame.
        2. Collect `predict_proba` output from every model.
        3. Compute element-wise mean across all model probability arrays.
        4. Select the class with the highest average probability.

    Parameters
    ----------
    input_dict : dict
        Raw environmental inputs (see `preprocess_input` for accepted keys).

    Returns
    -------
    dict
        {
            "crop":         str,   # scientific name (top prediction)
            "common_name":  str,   # common / trade name
            "confidence":   float, # average probability of top class [0, 1]
            "confidence_pct": str, # e.g. "87.34%"
            "models_used":  int,   # number of models that contributed
        }

    Raises
    ------
    RuntimeError
        If no models are loaded and load_models() fails.
    """
    # Ensure models are loaded (idempotent)
    if not _models_ok:
        success = load_models()
        if not success:
            raise RuntimeError("Ensemble models could not be loaded from disk.")

    t_start = time.perf_counter()

    # Step 1 – Preprocess
    X_df = preprocess_input(input_dict)

    # Step 2 – Collect probabilities from each model
    proba_list = predict_with_models(X_df)
    if not proba_list:
        raise RuntimeError("No model produced a valid prediction.")

    # Step 3 – Probability averaging (fully vectorised)
    proba_stack = np.array(proba_list)          # shape: (n_models, n_classes)
    avg_proba   = np.mean(proba_stack, axis=0)  # shape: (n_classes,)

    # Step 4 – Top class
    top_idx      = int(np.argmax(avg_proba))
    top_prob     = float(avg_proba[top_idx])
    sci_name     = _label_encoder.inverse_transform([top_idx])[0]
    common_name  = _crop_mapping.get(sci_name, sci_name)

    elapsed_ms = (time.perf_counter() - t_start) * 1000
    logger.info(
        "Ensemble prediction: '%s' (%.2f%%) — %d models, %.1f ms",
        sci_name, top_prob * 100, len(proba_list), elapsed_ms,
    )

    return {
        "crop":            sci_name,
        "common_name":     common_name,
        "confidence":      round(top_prob, 6),
        "confidence_pct":  f"{top_prob * 100:.2f}%",
        "models_used":     len(proba_list),
    }


# =============================================================================
# 5. get_top_k_recommendations()
# =============================================================================

def get_top_k_recommendations(
    input_dict: Dict[str, Any],
    k: int = 10,
) -> List[Dict[str, Any]]:
    """
    Return the top-k crop recommendations ranked by ensemble probability.

    Internally calls `load_models()` (no-op if already loaded), preprocesses
    the input, runs all models, averages probabilities, and sorts results.

    Parameters
    ----------
    input_dict : dict
        Raw environmental inputs (see `preprocess_input` for accepted keys).
    k : int, optional
        Number of top recommendations to return (default 10).

    Returns
    -------
    list of dict
        Sorted descending by probability. Each element:
        {
            "rank":            int,   # 1 = best
            "scientific_name": str,
            "common_name":     str,
            "probability":     float, # [0, 1], rounded to 6 dp
            "probability_pct": str,   # e.g. "87.34%"
            "confidence_label": str,  # "High" | "Moderate" | "Low"
        }

    Example
    -------
    >>> recs = get_top_k_recommendations({
    ...     "temperature": 28, "rainfall": 1200, "humidity": 70,
    ...     "ph": 6.5, "elevation": 300, "solar_radiation": 5.5,
    ...     "ndvi": 0.6, "soil_type": "Loamy",
    ...     "land_cover": "Agriculture", "season": "Kharif",
    ... }, k=10)
    >>> print(recs[0]["scientific_name"], recs[0]["probability_pct"])
    """
    # Ensure models are loaded
    if not _models_ok:
        success = load_models()
        if not success:
            raise RuntimeError("Ensemble models could not be loaded from disk.")

    # Preprocess + collect probabilities
    X_df       = preprocess_input(input_dict)
    proba_list = predict_with_models(X_df)
    if not proba_list:
        raise RuntimeError("No model produced a valid prediction.")

    # Average probabilities (vectorised)
    proba_stack = np.array(proba_list)          # (n_models, n_classes)
    avg_proba   = np.mean(proba_stack, axis=0)  # (n_classes,)

    # Sort descending and take top-k
    k_safe      = min(k, len(avg_proba))
    top_indices = np.argsort(avg_proba)[::-1][:k_safe]

    recommendations: List[Dict[str, Any]] = []
    for rank, idx in enumerate(top_indices, start=1):
        prob      = float(avg_proba[idx])
        sci_name  = _label_encoder.inverse_transform([idx])[0]
        common    = _crop_mapping.get(sci_name, sci_name)

        # Confidence label
        if prob >= 0.5:
            confidence_label = "High"
        elif prob >= 0.2:
            confidence_label = "Moderate"
        else:
            confidence_label = "Low"

        recommendations.append({
            "rank":             rank,
            "scientific_name":  sci_name,
            "common_name":      common,
            "probability":      round(prob, 6),
            "probability_pct":  f"{prob * 100:.2f}%",
            "confidence_label": confidence_label,
        })

    logger.info(
        "Top-%d recommendations generated. Best: '%s' (%.2f%%)",
        k_safe,
        recommendations[0]["scientific_name"] if recommendations else "N/A",
        (recommendations[0]["probability"] * 100) if recommendations else 0,
    )
    return recommendations


# =============================================================================
# Convenience: formatted output (suitable for CLI / Streamlit)
# =============================================================================

def format_prediction_output(input_dict: Dict[str, Any], k: int = 10) -> str:
    """
    Return a human-readable string showing the final prediction and top-k list.

    Parameters
    ----------
    input_dict : dict
        Raw environmental inputs.
    k : int
        Number of recommendations (default 10).

    Returns
    -------
    str
        Multi-line formatted output matching the required specification.
    """
    top = get_top_k_recommendations(input_dict, k=k)
    if not top:
        return "No predictions available."

    best = top[0]
    lines: List[str] = [
        "",
        "Final Prediction:",
        f"  Crop       : {best['scientific_name']}",
        f"  Common Name: {best['common_name']}",
        f"  Confidence : {best['probability_pct']}",
        "",
        f"Top {len(top)} Crop Recommendations:",
        "",
    ]
    for rec in top:
        lines.append(
            f"  {rec['rank']:2d}. {rec['scientific_name']}"
            f"  ({rec['common_name']}) — {rec['probability_pct']}"
        )

    return "\n".join(lines)
