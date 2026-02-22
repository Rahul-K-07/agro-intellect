from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import joblib
import numpy as np
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="AgroIntellect AI – Prediction Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load models at startup
MODEL_DIR = ".."  # CSV files are in parent directory (D:\Mainnn\)

try:
    model = joblib.load(f"{MODEL_DIR}/plant_lgbm_model.joblib")
    label_encoder = joblib.load(f"{MODEL_DIR}/plant_label_encoder.joblib")
    common_name_map = joblib.load(f"{MODEL_DIR}/plant_to_common_mapping.joblib")
    logger.info(f"✅ Models loaded. Classes: {len(label_encoder.classes_)}")
except Exception as e:
    logger.error(f"Failed to load models: {e}")
    model = None
    label_encoder = None
    common_name_map = {}

# Feature encoding maps
SOIL_TYPE_MAP = {
    "Loamy": 0, "Sandy loam": 1, "Clay": 2, "Red loam": 3,
    "Alluvial": 4, "Black cotton": 5, "Laterite": 6, "Sandy": 7,
}
LAND_COVER_MAP = {
    "Agriculture": 0, "Forest": 1, "Shrubland": 2, "Grassland": 3,
    "Wetland": 4, "Urban": 5, "Barren": 6,
}
SEASON_MAP = {
    "Kharif": 0, "Rabi": 1, "Zaid": 2, "Whole Year": 3, "Perennial": 4,
}


class PredictRequest(BaseModel):
    soil_type: str
    land_cover: str = "Agriculture"
    season: str
    temperature: float
    humidity: float
    rainfall: float
    ndvi: float
    elevation: Optional[float] = 300.0
    solar_radiation: Optional[float] = 5.5


class CropResult(BaseModel):
    scientificName: str
    commonName: str
    probability: float
    rank: int
    confidence: str
    shapFactors: List[dict]


class PredictResponse(BaseModel):
    predictions: List[CropResult]
    source: str = "lightgbm"


def get_confidence(prob: float) -> str:
    if prob >= 0.5:
        return "High"
    if prob >= 0.2:
        return "Moderate"
    return "Low"


def get_shap_factors(feature_values: dict, top_n: int = 3) -> List[dict]:
    """Return top-N feature importances as SHAP-like factors."""
    try:
        import shap
        # Build feature vector
        features = build_features(feature_values)
        explainer = shap.TreeExplainer(model)
        shap_values = explainer.shap_values(np.array([features]))
        # For multi-class, use the top predicted class
        feature_names = ["soil_type", "land_cover", "season", "temperature",
                        "humidity", "rainfall", "ndvi", "elevation", "solar_radiation"]
        # Average abs SHAP across classes
        avg_shap = np.mean(np.abs(shap_values), axis=0)[0]
        top_indices = np.argsort(avg_shap)[::-1][:top_n]
        factors = []
        for idx in top_indices:
            fname = feature_names[idx] if idx < len(feature_names) else f"f{idx}"
            val = features[idx]
            impact = "positive" if shap_values[0][idx] > 0 else "negative"
            factors.append({
                "feature": fname.replace("_", " ").title(),
                "value": str(round(val, 2)) if isinstance(val, float) else str(int(val)),
                "impact": impact,
            })
        return factors
    except Exception:
        # Fallback: return top feature values
        return [
            {"feature": "Season", "value": feature_values.get("season", ""), "impact": "positive"},
            {"feature": "Rainfall", "value": f"{feature_values.get('rainfall', 0):.0f}mm", "impact": "positive"},
            {"feature": "NDVI", "value": f"{feature_values.get('ndvi', 0):.2f}", "impact": "positive" if feature_values.get("ndvi", 0) > 0.4 else "negative"},
        ]


def build_features(req_dict: dict) -> list:
    soil = SOIL_TYPE_MAP.get(req_dict.get("soil_type", "Loamy"), 0)
    land = LAND_COVER_MAP.get(req_dict.get("land_cover", "Agriculture"), 0)
    season = SEASON_MAP.get(req_dict.get("season", "Kharif"), 0)
    return [
        soil,
        land,
        season,
        float(req_dict.get("temperature", 28)),
        float(req_dict.get("humidity", 75)),
        float(req_dict.get("rainfall", 1200)),
        float(req_dict.get("ndvi", 0.6)),
        float(req_dict.get("elevation", 300)),
        float(req_dict.get("solar_radiation", 5.5)),
    ]


@app.post("/predict", response_model=PredictResponse)
async def predict(req: PredictRequest):
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    req_dict = req.dict()
    features = build_features(req_dict)
    X = np.array([features], dtype=np.float32)

    # Get probabilities
    proba = model.predict_proba(X)[0]

    # Top 10 predictions
    top_indices = np.argsort(proba)[::-1][:10]

    results = []
    for rank, idx in enumerate(top_indices, 1):
        sci_name = label_encoder.inverse_transform([idx])[0]
        common = common_name_map.get(sci_name, sci_name)
        prob = float(proba[idx])

        results.append(CropResult(
            scientificName=sci_name,
            commonName=common,
            probability=round(prob, 4),
            rank=rank,
            confidence=get_confidence(prob),
            shapFactors=get_shap_factors(req_dict) if rank <= 3 else [],
        ))

    return PredictResponse(predictions=results)


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "model_loaded": model is not None,
        "classes": len(label_encoder.classes_) if label_encoder else 0,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=False)
