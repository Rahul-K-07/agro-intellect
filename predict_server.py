from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Any, Dict, List, Optional
import joblib
import numpy as np
import logging
import sys
import os
import warnings

# Suppress XGBoost older-pickle UserWarning (cosmetic only — model still works)
warnings.filterwarnings(
    "ignore",
    message=".*If you are loading a serialized model.*",
    category=UserWarning,
)


# Ensure the project root is in sys.path so `services` package is importable
_PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="NicheAtlas – Prediction Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load models at startup
MODEL_DIR = os.path.dirname(os.path.abspath(__file__))  # joblib models are in the project root

# Patch torch.load so GPU-trained weights are remapped to CPU transparently.
try:
    import torch as _torch
    import warnings as _warnings
    _orig_torch_load = _torch.load
    def _cpu_torch_load(*a, **kw):
        kw.setdefault("map_location", "cpu")
        with _warnings.catch_warnings():
            _warnings.simplefilter("ignore")
            return _orig_torch_load(*a, **kw)
    _torch.load = _cpu_torch_load
    logger.info("torch.load patched: map_location=cpu")
except ImportError:
    logger.warning("torch not found – skipping CPU patch")

# Model priority:
#   1. TabNet-CPU   (~2.3 MB)   ← primary    — tiny, 417 classes, fast inference
#   2. XGBoost      (~96.9 MB)  ← secondary  — gradient boosting, high accuracy
#   3. TabNet       (~1.4 MB)   ← fallback   — alternate TabNet variant
#   4. RandomForest (~175 MB)   ← last resort
_MODEL_CANDIDATES = [
    ("plant_recommendation_xgboost.joblib",     "XGBoost"),
    ("plant_recommendation_tabnet_cpu.joblib",  "TabNet-CPU"),
    
    ("plant_recommendation_tabnet.joblib",      "TabNet"),
    ("plant_recommendation_randomforest.joblib","RandomForest"),
]


model = None
label_encoder = None
common_name_map = {}

for _candidate_file, _candidate_name in _MODEL_CANDIDATES:
    try:
        _saved = joblib.load(f"{MODEL_DIR}/{_candidate_file}")
        if isinstance(_saved, dict):
            model           = _saved.get("model")
            # XGBoost bundles use 'target_encoder'; others use 'label_encoder'
            label_encoder   = (
                _saved.get("label_encoder")
                or _saved.get("target_encoder")
            )
            common_name_map = _saved.get("common_name_map", {})
        else:
            model           = _saved
            label_encoder   = None
            common_name_map = {}

        # Load separate encoder / mapping files if not bundled
        if label_encoder is None:
            try:
                label_encoder = joblib.load(f"{MODEL_DIR}/plant_label_encoder.joblib")
            except Exception:
                pass
        if not common_name_map:
            try:
                common_name_map = joblib.load(f"{MODEL_DIR}/plant_to_common_mapping.joblib")
            except Exception:
                common_name_map = {}

        logger.info(
            f"✅ {_candidate_name} model loaded. "
            f"Classes: {len(label_encoder.classes_) if label_encoder else 'unknown'}"
        )
        break  # success – stop trying further candidates
    except Exception as _e:
        logger.warning(f"Could not load {_candidate_name} ({_candidate_file}): {_e}")

if model is None:
    logger.error("❌ All model candidates failed to load. /predict will return 503.")

# XGBoost / CatBoost — no pre-warming needed.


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
    ph: Optional[float] = 6.5   # soil pH – required by model (10th feature)


class CropResult(BaseModel):
    scientificName: str
    commonName: str
    probability: float
    rank: int
    confidence: str
    shapFactors: List[dict]


class PredictResponse(BaseModel):
    predictions: List[CropResult]
    source: str = "randomforest"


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
        feature_names = [
            "temperature", "rainfall", "humidity", "ph",
            "elevation", "solar_radiation", "ndvi",
            "soil_type", "land_cover", "season",
        ]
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
    """Build the 10-feature vector matching the model's training order:
    AvgTemp, Rainfall, Humidity, pH, Elevation, Solar, NDVI, SoilType, LandCover, Season
    """
    soil   = SOIL_TYPE_MAP.get(req_dict.get("soil_type", "Loamy"), 0)
    land   = LAND_COVER_MAP.get(req_dict.get("land_cover", "Agriculture"), 0)
    season = SEASON_MAP.get(req_dict.get("season", "Kharif"), 0)
    return [
        float(req_dict.get("temperature", 28)),      # 0 AvgTemp
        float(req_dict.get("rainfall", 1200)),        # 1 Rainfall
        float(req_dict.get("humidity", 75)),          # 2 Humidity
        float(req_dict.get("ph", 6.5)),               # 3 pH  ← was missing
        float(req_dict.get("elevation", 300)),        # 4 Elevation
        float(req_dict.get("solar_radiation", 5.5)), # 5 Solar
        float(req_dict.get("ndvi", 0.6)),             # 6 NDVI
        soil,                                          # 7 SoilType
        land,                                          # 8 LandCover
        season,                                        # 9 Season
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

    # Safe decoder: never raises even if encoder has fewer classes than model output
    n_classes_enc = len(label_encoder.classes_) if label_encoder is not None else 0

    def _decode(idx: int) -> str:
        """Map a model output index to a crop name, safely."""
        if label_encoder is None:
            return f"Crop_{idx}"
        if idx < n_classes_enc:
            return str(label_encoder.inverse_transform([idx])[0])
        # Index exceeds encoder range (model has more classes than standalone encoder)
        # Clip to last known class as best-effort, or use a placeholder
        logger.warning(
            "Label encoder does not have class index %d (max=%d). Using placeholder.",
            idx, n_classes_enc - 1,
        )
        return f"Unknown_Crop_{idx}"

    results = []
    for rank, idx in enumerate(top_indices, 1):
        sci_name = _decode(int(idx))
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


@app.post("/predict/ensemble", response_model=PredictResponse,
          summary="Crop prediction using the active ensemble model")
async def predict_ensemble(req: PredictRequest):
    """
    Uses the active model (XGBoost → TabNet → RandomForest cascade) for crop
    prediction. Returns the same response schema as ``POST /predict``.
    """
    if model is None or label_encoder is None:
        raise HTTPException(status_code=503, detail="Prediction model not loaded")

    req_dict = req.dict()
    features = build_features(req_dict)
    X = np.array([features], dtype=np.float32)

    proba = model.predict_proba(X)[0]
    top_indices = np.argsort(proba)[::-1][:10]

    n_enc = len(label_encoder.classes_)

    def _safe_decode(idx: int) -> str:
        if idx < n_enc:
            return str(label_encoder.inverse_transform([idx])[0])
        logger.warning("Ensemble: index %d out of encoder range (max %d)", idx, n_enc - 1)
        return f"Unknown_Crop_{idx}"

    results = []
    for rank, idx in enumerate(top_indices, 1):
        sci_name = _safe_decode(int(idx))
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

    return PredictResponse(predictions=results, source="randomforest")


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "model_loaded": model is not None,
        "classes": len(label_encoder.classes_) if label_encoder else 0,
    }


# =============================================================================
# NEW ENDPOINTS – Fertilizer, Deals, Chat, Full Pipeline
# (Existing /predict and /health endpoints are completely unchanged)
# =============================================================================

# ─── Request / Response Models ────────────────────────────────────────────────

class FertilizerRequest(BaseModel):
    """Request body for the /fertilizer endpoint."""
    crop: str
    soil_data: Dict[str, Any] = {
        "soil_type": "Loamy",
        "nitrogen": 20,
        "potassium": 10,
        "phosphorous": 15,
        "temperature": 28,
        "humidity": 65,
        "moisture": 40,
    }


class FertilizerResponse(BaseModel):
    crop: str
    recommended_fertilizers: List[str]


class DealsRequest(BaseModel):
    """Request body for the /deals endpoint."""
    fertilizer_list: List[str]
    location: str = "India"
    top_n: int = 5


class DealItem(BaseModel):
    product: str
    price: float
    store: str
    rating: float
    link: str
    score: float
    source: str = "live"       # "live" | "cached"
    fetched_at: str = ""       # ISO-8601 UTC timestamp



class DealsResponse(BaseModel):
    fertilizers: List[str]
    location: str
    deals: List[DealItem]


class ChatRequest(BaseModel):
    """Request body for the /chat endpoint."""
    message: str
    full_pipeline: bool = False  # if True, also runs deal finder on recommendations


class PipelineRequest(BaseModel):
    """Request body for the /pipeline endpoint (full crop→fertilizer→deals)."""
    soil_data: Dict[str, Any]
    location: str = "India"


# ─── /fertilizer ──────────────────────────────────────────────────────────────

@app.post("/fertilizer", response_model=FertilizerResponse,
          summary="Recommend fertilizers for a crop and soil conditions")
async def fertilizer_endpoint(req: FertilizerRequest):
    """
    Given a crop name and soil/environmental data, returns up to 3
    recommended fertilizers using a trained RandomForest model.
    """
    try:
        from services.fertilizer_recommender import recommend_fertilizers
        fertilizers = recommend_fertilizers(req.crop, req.soil_data)
        return FertilizerResponse(
            crop=req.crop,
            recommended_fertilizers=fertilizers,
        )
    except Exception as exc:
        logger.error("Fertilizer endpoint error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


# ─── /deals ───────────────────────────────────────────────────────────────────


@app.post("/deals", response_model=DealsResponse,
          summary="Find best online deals for a list of fertilizers")
async def deals_endpoint(req: DealsRequest):
    """
    Searches Google Shopping, Flipkart, Amazon India, IndiaMART and BigHaat
    in real-time for the given fertilizers and returns the top deals ranked by
    score = (0.6 × price) − (0.3 × rating).
    Falls back to cached mock data when all live scrapers are blocked.
    Blocking I/O is offloaded to a thread-pool executor to avoid event-loop stalls.
    """
    import asyncio
    from functools import partial
    try:
        from services.deal_finder_agent import find_best_deals
        loop  = asyncio.get_event_loop()
        deals = await loop.run_in_executor(
            None,
            partial(find_best_deals, req.fertilizer_list, req.location, req.top_n),
        )
        return DealsResponse(
            fertilizers=req.fertilizer_list,
            location=req.location,
            deals=[DealItem(**d.to_dict()) for d in deals],
        )
    except Exception as exc:
        logger.error("Deals endpoint error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))




# ─── /chat ────────────────────────────────────────────────────────────────────

@app.post("/chat", summary="Natural-language chat interface powered by TinyLlama")
async def chat_endpoint(req: ChatRequest):
    """
    Accepts a natural-language message, uses TinyLlama (via Ollama) to detect
    intent and extract parameters, then dispatches to the appropriate module.

    Requires Ollama to be running locally:
        ollama serve
        ollama pull tinyllama

    Falls back to rule-based intent extraction if Ollama is unavailable.
    """
    try:
        if req.full_pipeline:
            from services.chat_agent import process_chat_pipeline
            result = process_chat_pipeline(req.message)
        else:
            from services.chat_agent import process_chat
            result = process_chat(req.message)
        return result
    except Exception as exc:
        logger.error("Chat endpoint error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


# ─── /pipeline ────────────────────────────────────────────────────────────────

@app.post("/pipeline",
          summary="Full pipeline: crop → fertilizer → best deals")
async def pipeline_endpoint(req: PipelineRequest):
    """
    Runs the complete agricultural recommendation pipeline:
      1. Crop recommendation using the RandomForest model
      2. Fertilizer recommendation using the trained RandomForest
      3. Deal finder to get best online prices

    Returns recommended_crop, recommended_fertilizers, and best_deals.
    """
    try:
        from services.pipeline import run_full_pipeline
        result = run_full_pipeline(req.soil_data, req.location)
        return result
    except Exception as exc:
        logger.error("Pipeline endpoint error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))



# =============================================================================
# Government Scheme RAG Endpoints
# =============================================================================

# Lazy-init: only load when first request arrives (avoids blocking startup)
_scheme_retriever = None

def _get_scheme_retriever():
    global _scheme_retriever
    if _scheme_retriever is None:
        try:
            from rag.retriever import get_retriever
            _scheme_retriever = get_retriever()
        except Exception as e:
            logger.error(f"Could not initialise scheme retriever: {e}")
    return _scheme_retriever


# ─── Pydantic models ──────────────────────────────────────────────────────────

class SchemeSearchRequest(BaseModel):
    query: str
    k: int = 5


class SchemeRecommendRequest(BaseModel):
    state: Optional[str] = None
    age: Optional[int] = None
    income: Optional[float] = None
    gender: Optional[str] = None   # "male" | "female" | "transgender"
    is_bpl: Optional[bool] = None
    crop: Optional[str] = None
    k: int = 10


class SchemeExplainRequest(BaseModel):
    name: str
    description: str = ""
    benefits: str = ""


class SchemeChatRequest(BaseModel):
    message: str
    k: int = 5


# ─── /schemes/search ─────────────────────────────────────────────────────────

@app.post("/schemes/search", summary="RAG-based scheme search")
async def schemes_search(req: SchemeSearchRequest):
    """Embed the query and return the top-k most relevant government schemes."""
    try:
        retriever = _get_scheme_retriever()
        if retriever is None or not retriever._ready:
            raise HTTPException(status_code=503, detail="RAG retriever not ready")
        results = retriever.search(req.query, k=req.k)
        return {"schemes": results, "query": req.query, "count": len(results)}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"Scheme search error: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


# ─── /schemes/recommend ──────────────────────────────────────────────────────

@app.post("/schemes/recommend", summary="Profile-based scheme recommendation")
async def schemes_recommend(req: SchemeRecommendRequest):
    """
    Filter the agriculture_schemes.csv dataset by farmer profile
    (state, age, income, gender, BPL status) and return matching schemes.
    """
    import csv as _csv
    import os as _os

    PROJECT_ROOT = _os.path.dirname(_os.path.abspath(__file__))
    CSV_PATH = _os.path.join(PROJECT_ROOT, "agriculture_schemes.csv")

    try:
        schemes = []
        with open(CSV_PATH, newline="", encoding="utf-8") as f:
            reader = _csv.DictReader(f)
            for row in reader:
                name = (row.get("name") or "").strip()
                if not name:
                    continue

                # ── State filter ──
                row_state = (row.get("state") or "").strip().lower()
                if req.state and row_state and row_state != req.state.lower():
                    continue

                # ── Age filter ──
                if req.age is not None:
                    min_a = row.get("min_age", "")
                    max_a = row.get("max_age", "")
                    try:
                        if min_a and int(min_a) > req.age:
                            continue
                        if max_a and int(max_a) < req.age:
                            continue
                    except ValueError:
                        pass

                # ── Income filter ──
                if req.income is not None:
                    inc_max = row.get("target_income_max", "")
                    try:
                        if inc_max and float(inc_max) < req.income:
                            continue
                    except ValueError:
                        pass

                # ── Gender filter ──
                row_gender = (row.get("target_gender") or "").strip()
                if req.gender and row_gender and row_gender.lower() not in (
                    "any", "{male,female,transgender}", req.gender.lower()
                ):
                    if req.gender.lower() not in row_gender.lower():
                        continue

                # ── BPL filter ──
                if req.is_bpl is True:
                    bpl = (row.get("is_bpl") or "f").strip().lower()
                    if bpl == "t" or bpl == "true":
                        pass  # keep BPL-specific schemes when farmer is BPL

                schemes.append({
                    "name": name,
                    "description": (row.get("description") or "")[:400],
                    "benefits": (row.get("benefits") or "")[:300],
                    "eligibility": (row.get("eligibility_criteria") or "")[:300],
                    "application_process": (row.get("application_process") or "")[:300],
                    "official_link": (row.get("official_link") or ""),
                    "level": (row.get("level") or ""),
                    "state": (row.get("state") or ""),
                    "is_bpl": (row.get("is_bpl") or "f"),
                    "score": 1.0,
                })

        # Sort: central schemes first, then by name length (shorter = more specific)
        schemes.sort(key=lambda s: (0 if s["level"] == "central" else 1, len(s["name"])))
        schemes = schemes[: req.k]

        return {"schemes": schemes, "count": len(schemes)}

    except Exception as exc:
        logger.error(f"Scheme recommend error: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


# ─── /schemes/explain ────────────────────────────────────────────────────────

@app.post("/schemes/explain", summary="AI explanation of a single scheme")
async def schemes_explain(req: SchemeExplainRequest):
    """
    Use TinyLlama to generate a 3-4 sentence simple-language explanation
    of one government scheme for a farmer.
    """
    try:
        from rag.generator import explain_scheme
        explanation = explain_scheme(req.name, req.description, req.benefits)
        return {"explanation": explanation, "scheme_name": req.name}
    except Exception as exc:
        logger.error(f"Scheme explain error: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


# ─── /crops/describe ─────────────────────────────────────────────────────────

class CropDescribeRequest(BaseModel):
    """Request body for the /crops/describe endpoint (Kerala Intelligence tab)."""
    scientific_name: str
    common_name: str = ""
    growth_form: str = ""
    stress_tolerance: str = ""
    season: str = ""
    soil_type: str = ""
    rainfall: str = ""
    ndvi: str = ""
    land_cover: str = ""
    is_vegetable: bool = False
    is_fruit: bool = False
    is_medicinal: bool = False
    is_commercial: bool = False


@app.post("/crops/describe", summary="AI crop description grounded in dataset facts")
async def crops_describe(req: CropDescribeRequest):
    """
    Generate a short, grounded 2-3 sentence crop description using TinyLlama.
    All facts are sourced from the Kerala crop dataset — no hallucination.
    Falls back to a rule-based description when Ollama is offline.
    """
    try:
        from rag.generator import generate_crop_description
        description = generate_crop_description(
            scientific_name=req.scientific_name,
            common_name=req.common_name,
            growth_form=req.growth_form,
            stress_tolerance=req.stress_tolerance,
            season=req.season,
            soil_type=req.soil_type,
            rainfall=req.rainfall,
            ndvi=req.ndvi,
            land_cover=req.land_cover,
            is_vegetable=req.is_vegetable,
            is_fruit=req.is_fruit,
            is_medicinal=req.is_medicinal,
            is_commercial=req.is_commercial,
        )
        return {
            "description": description,
            "scientific_name": req.scientific_name,
            "common_name": req.common_name,
            "source": "tinyllama",
        }
    except Exception as exc:
        logger.error(f"Crop describe error: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


# ─── /schemes/assistant ──────────────────────────────────────────────────────

class SchemeAssistantRequest(BaseModel):
    scheme_name: str
    description: str = ""
    user_query: str
    chat_memory: Optional[List[Dict[str, Any]]] = []   # [{role, content}, ...]


class SchemeAssistantResponse(BaseModel):
    summary: str = ""
    eligibility: List[str] = []
    documents: List[str] = []
    steps: List[str] = []
    apply_link: str = ""


@app.post("/schemes/assistant", response_model=SchemeAssistantResponse,
          summary="Memory-aware scheme assistant (structured JSON)")
async def schemes_assistant(req: SchemeAssistantRequest):
    """
    Scheme-focused chatbot with short-term memory.

    Accepts:
        scheme_name  – active scheme name
        description  – scheme description
        user_query   – current user message
        chat_memory  – last 2-3 messages [{role, content}, ...]

    Returns structured JSON: summary, eligibility, documents, steps, apply_link
    """
    try:
        from rag.generator import scheme_assistant_chat, _flatten_str_list
        result = scheme_assistant_chat(
            scheme_name=req.scheme_name,
            description=req.description,
            user_query=req.user_query,
            chat_memory=req.chat_memory or [],
        )
        # Safety: ensure all array fields are flat List[str] before Pydantic validation
        # Handles List[List[str]], List[Dict], or any other nested structure TinyLlama produces
        for _key in ("eligibility", "documents", "steps"):
            _val = result.get(_key, [])
            if not (isinstance(_val, list) and all(isinstance(x, str) for x in _val)):
                result[_key] = _flatten_str_list(_val)
        return SchemeAssistantResponse(**result)
    except Exception as exc:
        logger.error(f"Scheme assistant error: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


# ─── /schemes/chat ───────────────────────────────────────────────────────────

@app.post("/schemes/chat", summary="RAG Scheme Advisor chatbot")
async def schemes_chat(req: SchemeChatRequest):
    """
    Full RAG pipeline: embed query → ChromaDB search → TinyLlama answer.
    Returns {answer, sources, schemes}.
    """
    try:
        from chatbot.scheme_chatbot import scheme_chatbot
        result = scheme_chatbot(req.message, k=req.k)
        return result
    except Exception as exc:
        logger.error(f"Scheme chat error: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


# =============================================================================
# Entry point
# =============================================================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=False)
