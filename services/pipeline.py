"""
services/pipeline.py
=====================
Unified agricultural AI pipeline that chains:
    1. Crop recommendation  (XGBoost / CatBoost via predict_server model)
    2. Fertilizer recommendation  (RandomForest, trained separately)
    3. Deal finder  (web scraping / mock)

Public API
----------
    run_full_pipeline(soil_data, location) -> dict
    run_fertilizer_pipeline(crop, soil_data, location) -> dict
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


# ─── Helper: load crop model from predict_server context ─────────────────────
def _predict_crop(soil_data: Dict[str, Any]) -> Optional[str]:
    """
    Call the XGBoost / CatBoost crop model (loaded in predict_server.py globals)
    and return the top-1 recommended crop name.

    If the model is not loaded, returns the crop from soil_data (if provided)
    or None so the pipeline can still continue without crop prediction.
    """
    try:
        # Try to reuse the already-loaded model from predict_server
        import predict_server as ps

        if ps.model is None or ps.label_encoder is None:
            logger.warning("Crop model not loaded in predict_server – skipping crop step.")
            return soil_data.get("crop")

        import numpy as np
        features = ps.build_features(soil_data)
        X = np.array([features], dtype=np.float32)
        proba = ps.model.predict_proba(X)[0]
        top_idx = int(np.argmax(proba))
        sci_name = ps.label_encoder.inverse_transform([top_idx])[0]
        common   = ps.common_name_map.get(sci_name, sci_name)
        logger.info("Crop predicted: %s (%s)", common, sci_name)
        return common

    except Exception as exc:
        logger.warning("Crop prediction failed: %s", exc)
        # Fall back to whatever crop was passed in soil_data
        return soil_data.get("crop")


# ─── Public API ───────────────────────────────────────────────────────────────

def run_full_pipeline(
    soil_data: Dict[str, Any],
    location: str = "India",
) -> Dict[str, Any]:
    """
    Run the full agricultural recommendation pipeline.

    Parameters
    ----------
    soil_data : dict
        Keys accepted by both the crop model and fertilizer recommender:
            soil_type, land_cover, season, temperature, humidity,
            rainfall, ndvi, elevation, solar_radiation,
            nitrogen, potassium, phosphorous, moisture,
            crop  (optional – if supplied, skips crop prediction)
    location : str
        City or region for deal search (e.g. ``"Delhi"``).

    Returns
    -------
    dict
        {
            "recommended_crop": str | None,
            "recommended_fertilizers": List[str],
            "best_deals": List[dict],
            "location": str,
        }

    Example
    -------
    >>> result = run_full_pipeline({
    ...    "soil_type": "Loamy", "season": "Kharif",
    ...    "temperature": 28, "humidity": 70, "rainfall": 1200, "ndvi": 0.6,
    ...    "nitrogen": 20, "potassium": 10, "phosphorous": 15, "moisture": 40,
    ... }, location="Delhi")
    """
    result: Dict[str, Any] = {
        "recommended_crop": None,
        "recommended_fertilizers": [],
        "best_deals": [],
        "location": location,
    }

    # ── Step 1: Crop Recommendation ───────────────────────────────────────────
    crop = _predict_crop(soil_data)
    result["recommended_crop"] = crop
    logger.info("Pipeline – Step 1 complete. Crop: %s", crop)

    # ── Step 2: Fertilizer Recommendation ────────────────────────────────────
    if crop:
        try:
            from services.fertilizer_recommender import recommend_fertilizers
            fertilizers = recommend_fertilizers(crop, soil_data)
            result["recommended_fertilizers"] = fertilizers
            logger.info("Pipeline – Step 2 complete. Fertilizers: %s", fertilizers)
        except Exception as exc:
            logger.error("Fertilizer recommendation failed in pipeline: %s", exc)
            result["recommended_fertilizers"] = []
    else:
        logger.warning("Pipeline – Step 2 skipped (no crop available).")

    # ── Step 3: Deal Finder ───────────────────────────────────────────────────
    fertilizers_to_search: List[str] = result["recommended_fertilizers"]
    if not fertilizers_to_search:
        fertilizers_to_search = ["Urea", "DAP"]  # sensible defaults

    try:
        from services.deal_finder_agent import find_best_deals
        deals = find_best_deals(fertilizers_to_search, location)
        result["best_deals"] = [d.to_dict() for d in deals]
        logger.info("Pipeline – Step 3 complete. Deals found: %d", len(deals))
    except Exception as exc:
        logger.error("Deal finder failed in pipeline: %s", exc)
        result["best_deals"] = []

    return result


def run_fertilizer_pipeline(
    crop: str,
    soil_data: Dict[str, Any],
    location: str = "India",
) -> Dict[str, Any]:
    """
    Shorter pipeline: skip crop prediction and go straight to
    fertilizer recommendation + deal finder.

    Parameters
    ----------
    crop : str
        Known crop name (e.g. ``"Wheat"``).
    soil_data : dict
        Soil / environmental parameters (see ``run_full_pipeline``).
    location : str
        City / region for deal search.

    Returns
    -------
    dict
        {
            "crop": str,
            "recommended_fertilizers": List[str],
            "best_deals": List[dict],
            "location": str,
        }
    """
    result: Dict[str, Any] = {
        "crop": crop,
        "recommended_fertilizers": [],
        "best_deals": [],
        "location": location,
    }

    # Step 1: Fertilizer recommendation
    try:
        from services.fertilizer_recommender import recommend_fertilizers
        fertilizers = recommend_fertilizers(crop, soil_data)
        result["recommended_fertilizers"] = fertilizers
    except Exception as exc:
        logger.error("Fertilizer recommendation failed: %s", exc)

    # Step 2: Deal finder
    fertilizers_to_search = result["recommended_fertilizers"] or ["Urea", "DAP"]
    try:
        from services.deal_finder_agent import find_best_deals
        deals = find_best_deals(fertilizers_to_search, location)
        result["best_deals"] = [d.to_dict() for d in deals]
    except Exception as exc:
        logger.error("Deal finder failed: %s", exc)

    return result
