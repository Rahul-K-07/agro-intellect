# AgroIntellect — Project Code Reference

---

## 1. Backend API Server (`predict_server.py`)

```python
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Any, Dict, List, Optional
import joblib, numpy as np, logging, sys, os

_PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="NicheAtlas – Prediction Service", version="1.0.0")
app.add_middleware(CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

MODEL_DIR = os.path.dirname(os.path.abspath(__file__))

# Patch torch.load for CPU
try:
    import torch as _torch, warnings as _warnings
    _orig = _torch.load
    def _cpu_load(*a, **kw):
        kw.setdefault("map_location", "cpu")
        with _warnings.catch_warnings():
            _warnings.simplefilter("ignore")
            return _orig(*a, **kw)
    _torch.load = _cpu_load
except ImportError:
    pass

# Load RandomForest model
try:
    _saved = joblib.load(f"{MODEL_DIR}/plant_recommendation_randomforest.joblib")
    if isinstance(_saved, dict):
        model = _saved.get("model")
        label_encoder = _saved.get("label_encoder")
        common_name_map = _saved.get("common_name_map", {})
    else:
        model = _saved; label_encoder = None; common_name_map = {}
    if label_encoder is None:
        label_encoder = joblib.load(f"{MODEL_DIR}/plant_label_encoder.joblib")
    if not common_name_map:
        common_name_map = joblib.load(f"{MODEL_DIR}/plant_to_common_mapping.joblib")
except Exception as e:
    model = None; label_encoder = None; common_name_map = {}

# Encoding maps
SOIL_TYPE_MAP = {"Loamy":0,"Sandy loam":1,"Clay":2,"Red loam":3,"Alluvial":4,"Black cotton":5,"Laterite":6,"Sandy":7}
LAND_COVER_MAP = {"Agriculture":0,"Forest":1,"Shrubland":2,"Grassland":3,"Wetland":4,"Urban":5,"Barren":6}
SEASON_MAP = {"Kharif":0,"Rabi":1,"Zaid":2,"Whole Year":3,"Perennial":4}

class PredictRequest(BaseModel):
    soil_type: str; land_cover: str = "Agriculture"; season: str
    temperature: float; humidity: float; rainfall: float; ndvi: float
    elevation: Optional[float] = 300.0; solar_radiation: Optional[float] = 5.5
    ph: Optional[float] = 6.5

class CropResult(BaseModel):
    scientificName: str; commonName: str; probability: float
    rank: int; confidence: str; shapFactors: List[dict]

class PredictResponse(BaseModel):
    predictions: List[CropResult]; source: str = "randomforest"

def get_confidence(prob):
    if prob >= 0.5: return "High"
    if prob >= 0.2: return "Moderate"
    return "Low"

def build_features(req_dict):
    soil = SOIL_TYPE_MAP.get(req_dict.get("soil_type","Loamy"),0)
    land = LAND_COVER_MAP.get(req_dict.get("land_cover","Agriculture"),0)
    season = SEASON_MAP.get(req_dict.get("season","Kharif"),0)
    return [
        float(req_dict.get("temperature",28)), float(req_dict.get("rainfall",1200)),
        float(req_dict.get("humidity",75)),    float(req_dict.get("ph",6.5)),
        float(req_dict.get("elevation",300)),  float(req_dict.get("solar_radiation",5.5)),
        float(req_dict.get("ndvi",0.6)),       soil, land, season,
    ]

@app.post("/predict", response_model=PredictResponse)
async def predict(req: PredictRequest):
    if model is None: raise HTTPException(503, "Model not loaded")
    req_dict = req.dict()
    X = np.array([build_features(req_dict)], dtype=np.float32)
    proba = model.predict_proba(X)[0]
    top_indices = np.argsort(proba)[::-1][:10]
    results = []
    for rank, idx in enumerate(top_indices, 1):
        sci = label_encoder.inverse_transform([idx])[0]
        results.append(CropResult(
            scientificName=sci, commonName=common_name_map.get(sci, sci),
            probability=round(float(proba[idx]),4), rank=rank,
            confidence=get_confidence(float(proba[idx])), shapFactors=[]))
    return PredictResponse(predictions=results)

@app.post("/predict/ensemble", response_model=PredictResponse)
async def predict_ensemble(req: PredictRequest):
    return await predict(req)  # uses same RF model, source="randomforest"

@app.get("/health")
async def health():
    return {"status":"ok","model_loaded":model is not None,
            "classes":len(label_encoder.classes_) if label_encoder else 0}

@app.post("/fertilizer")
async def fertilizer_endpoint(req):
    from services.fertilizer_recommender import recommend_fertilizers
    return {"crop":req.crop, "recommended_fertilizers":recommend_fertilizers(req.crop,req.soil_data)}

@app.post("/deals")
async def deals_endpoint(req):
    import asyncio; from functools import partial
    from services.deal_finder_agent import find_best_deals
    loop = asyncio.get_event_loop()
    deals = await loop.run_in_executor(None, partial(find_best_deals,req.fertilizer_list,req.location,req.top_n))
    return {"fertilizers":req.fertilizer_list,"location":req.location,"deals":[d.to_dict() for d in deals]}

@app.post("/chat")
async def chat_endpoint(req):
    from services.chat_agent import process_chat_pipeline, process_chat
    return process_chat_pipeline(req.message) if req.full_pipeline else process_chat(req.message)

@app.post("/pipeline")
async def pipeline_endpoint(req):
    from services.pipeline import run_full_pipeline
    return run_full_pipeline(req.soil_data, req.location)

# RAG scheme endpoints
_scheme_retriever = None
def _get_scheme_retriever():
    global _scheme_retriever
    if _scheme_retriever is None:
        from rag.retriever import get_retriever
        _scheme_retriever = get_retriever()
    return _scheme_retriever

@app.post("/schemes/search")
async def schemes_search(req):
    retriever = _get_scheme_retriever()
    results = retriever.search(req.query, k=req.k)
    return {"schemes":results,"query":req.query,"count":len(results)}

@app.post("/schemes/explain")
async def schemes_explain(req):
    from rag.generator import explain_scheme
    return {"explanation":explain_scheme(req.name,req.description,req.benefits),"scheme_name":req.name}

@app.post("/schemes/chat")
async def schemes_chat(req):
    from chatbot.scheme_chatbot import scheme_chatbot
    return scheme_chatbot(req.message, k=req.k)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=False)
```

---

## 2. Ensemble / TabNet Predictor (`services/ensemble_predictor.py`)

```python
"""
TabNet-based crop recommendation. Highest accuracy, ~1.4 MB.
Public API: ensemble_prediction(input_dict), get_top_k_recommendations(input_dict, k)
"""
import os, logging, time
from typing import Any, Dict, List, Optional
import numpy as np, pandas as pd

logger = logging.getLogger(__name__)
_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SOIL_TYPE_MAP = {"Loamy":0,"Sandy loam":1,"Clay":2,"Red loam":3,"Alluvial":4,"Black cotton":5,"Laterite":6,"Sandy":7}
LAND_COVER_MAP = {"Agriculture":0,"Forest":1,"Shrubland":2,"Grassland":3,"Wetland":4,"Urban":5,"Barren":6}
SEASON_MAP = {"Kharif":0,"Rabi":1,"Zaid":2,"Whole Year":3,"Perennial":4}
FEATURE_COLUMNS = ["AvgTemp","Rainfall","Humidity","pH","Elevation","Solar","NDVI","SoilType","LandCover","Season"]

_models, _label_encoder, _crop_mapping, _models_ok = {}, None, {}, False

def load_models() -> bool:
    global _models, _label_encoder, _crop_mapping, _models_ok
    if _models_ok: return True
    import joblib
    _label_encoder = joblib.load(os.path.join(_BASE_DIR,"plant_label_encoder.joblib"))
    _crop_mapping  = joblib.load(os.path.join(_BASE_DIR,"plant_to_common_mapping.joblib"))
    _models["tabnet"] = joblib.load(os.path.join(_BASE_DIR,"plant_recommendation_tabnet.joblib"))
    _models_ok = True
    return True

def preprocess_input(input_dict: Dict[str, Any]) -> pd.DataFrame:
    d = {k.lower().replace(" ","_"):v for k,v in input_dict.items()}
    row = [
        float(d.get("avgtemp",d.get("temperature",28))),
        float(d.get("rainfall",1200)),
        float(d.get("humidity",70)),
        float(d.get("ph",6.5)),
        float(d.get("elevation",300)),
        float(d.get("solar",d.get("solar_radiation",5.5))),
        float(d.get("ndvi",0.6)),
        SOIL_TYPE_MAP.get(str(d.get("soiltype",d.get("soil_type","Loamy"))),0),
        LAND_COVER_MAP.get(str(d.get("landcover",d.get("land_cover","Agriculture"))),0),
        SEASON_MAP.get(str(d.get("season","Kharif")),0),
    ]
    return pd.DataFrame([row], columns=FEATURE_COLUMNS).astype(np.float32)

def get_top_k_recommendations(input_dict: Dict[str, Any], k: int = 10) -> List[Dict[str, Any]]:
    if not _models_ok: load_models()
    X = preprocess_input(input_dict).to_numpy(dtype=np.float32)
    proba = np.mean([_models["tabnet"].predict_proba(X)[0]], axis=0)
    top_indices = np.argsort(proba)[::-1][:k]
    recs = []
    for rank, idx in enumerate(top_indices, 1):
        prob = float(proba[idx])
        sci  = _label_encoder.inverse_transform([idx])[0]
        recs.append({
            "rank": rank, "scientific_name": sci,
            "common_name": _crop_mapping.get(sci, sci),
            "probability": round(prob,6), "probability_pct": f"{prob*100:.2f}%",
            "confidence_label": "High" if prob>=0.5 else "Moderate" if prob>=0.2 else "Low",
        })
    return recs

def ensemble_prediction(input_dict: Dict[str, Any]) -> Dict[str, Any]:
    if not _models_ok: load_models()
    X = preprocess_input(input_dict).to_numpy(dtype=np.float32)
    proba = _models["tabnet"].predict_proba(X)[0]
    top_idx = int(np.argmax(proba))
    sci = _label_encoder.inverse_transform([top_idx])[0]
    prob = float(proba[top_idx])
    return {"crop":sci,"common_name":_crop_mapping.get(sci,sci),
            "confidence":round(prob,6),"confidence_pct":f"{prob*100:.2f}%","models_used":1}
```

---

## 3. Chat Agent (`services/chat_agent.py`)

```python
"""
TinyLlama-powered chat agent via Ollama. Falls back to rule-based NLP.
Public API: process_chat(msg), extract_intent(msg), process_chat_pipeline(msg)
"""
import json, logging, re
logger = logging.getLogger(__name__)

INTENT_CROP   = "crop_recommendation"
INTENT_FERT   = "fertilizer_recommendation"
INTENT_DEALS  = "find_fertilizer_deals"
INTENT_GENERAL= "general_query"
_MODEL = "tinyllama"
_OLLAMA = "http://localhost:11434"

_SYSTEM_PROMPT = """You are NicheAtlas, an agricultural assistant.
Respond ONLY with JSON: {"intent":"<intent_name>","params":{...}}
Intents: crop_recommendation, fertilizer_recommendation, find_fertilizer_deals, general_query"""

def _call_ollama(msg: str) -> str:
    import requests
    resp = requests.post(f"{_OLLAMA}/api/chat", json={
        "model":_MODEL,"stream":False,
        "messages":[{"role":"system","content":_SYSTEM_PROMPT},{"role":"user","content":msg}]
    }, timeout=30)
    return resp.json()["message"]["content"].strip()

def _rule_based_intent(msg: str) -> dict:
    m = msg.lower()
    if any(k in m for k in ["deal","price","buy","cheap","₹"]):
        return {"intent":INTENT_DEALS,"params":{"fertilizers":["Urea","DAP"],"location":"India"}}
    if any(k in m for k in ["fertilizer","urea","dap","npk"]):
        return {"intent":INTENT_FERT,"params":{"crop":"Wheat","soil_type":"Loamy","nitrogen":20,"potassium":10,"phosphorous":15,"temperature":28,"humidity":65,"moisture":40}}
    if any(k in m for k in ["grow","crop","plant","farm","cultivat"]):
        return {"intent":INTENT_CROP,"params":{"soil_type":"Loamy","season":"Kharif","temperature":28,"humidity":70,"rainfall":1200,"ndvi":0.6}}
    return {"intent":INTENT_GENERAL,"params":{"question":msg}}

def extract_intent(msg: str) -> dict:
    try:
        raw = _call_ollama(msg)
        m = re.search(r"\{.*\}", raw, re.DOTALL)
        if m:
            parsed = json.loads(m.group())
            if "intent" in parsed and "params" in parsed: return parsed
    except Exception: pass
    return _rule_based_intent(msg)

def _dispatch(intent_data: dict) -> dict:
    intent = intent_data.get("intent", INTENT_GENERAL)
    params = intent_data.get("params", {})
    response = {"intent":intent,"params":params}
    if intent == INTENT_FERT:
        from services.fertilizer_recommender import recommend_fertilizers
        crop = params.get("crop","Wheat")
        response["result"] = {"crop":crop,"recommended_fertilizers":recommend_fertilizers(crop,params)}
    elif intent == INTENT_DEALS:
        from services.deal_finder_agent import find_best_deals
        deals = find_best_deals(params.get("fertilizers",["Urea","DAP"]), params.get("location","India"))
        response["result"] = {"deals":[d.to_dict() for d in deals]}
    elif intent == INTENT_CROP:
        response["result"] = {"message":"Use /predict endpoint with soil/climate data.","params":params}
    else:
        response["result"] = {"message":"I can help with crop recommendations, fertilizers, and deals."}
    return response

def process_chat(msg: str) -> dict:
    return _dispatch(extract_intent(msg))

def process_chat_pipeline(msg: str) -> dict:
    result = process_chat(msg)
    if result.get("intent") == INTENT_FERT and "result" in result:
        ferts = result["result"].get("recommended_fertilizers",[])
        if ferts:
            from services.deal_finder_agent import find_best_deals
            deals = find_best_deals(ferts, result.get("params",{}).get("location","India"))
            result["result"]["deals"] = [d.to_dict() for d in deals]
    return result
```

---

## 4. Fertilizer Recommender (`services/fertilizer_recommender.py`)

```python
"""
RandomForest fertilizer recommender.
Public API: recommend_fertilizers(crop, soil_data) -> List[str]
"""
import os, logging
from typing import Any, Dict, List
import numpy as np

logger = logging.getLogger(__name__)
_BASE_DIR   = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_MODELS_DIR = os.path.join(_BASE_DIR,"models")
_model = _soil_enc = _crop_enc = _label_enc = None
_models_ok = False

def _load_models():
    global _model,_soil_enc,_crop_enc,_label_enc,_models_ok
    if _models_ok: return
    import joblib
    _model     = joblib.load(os.path.join(_MODELS_DIR,"fertilizer_model.joblib"))
    _soil_enc  = joblib.load(os.path.join(_MODELS_DIR,"fertilizer_soil_encoder.joblib"))
    _crop_enc  = joblib.load(os.path.join(_MODELS_DIR,"fertilizer_crop_encoder.joblib"))
    _label_enc = joblib.load(os.path.join(_MODELS_DIR,"fertilizer_label_encoder.joblib"))
    _models_ok = True

_HEURISTIC = {
    "wheat":["Urea","DAP","20-20"],"rice":["Urea","10-26-26","14-35-14"],
    "maize":["Urea","DAP","17-17-17"],"cotton":["DAP","14-35-14","20-20"],
    "tomato":["DAP","Urea","17-17-17"],"potato":["Urea","DAP","20-20"],
}

def recommend_fertilizers(crop: str, soil_data: Dict[str, Any]) -> List[str]:
    _load_models()
    if not _models_ok:
        return _HEURISTIC.get(crop.lower(), ["Urea","DAP","17-17-17"])
    sd = {k.lower():v for k,v in soil_data.items()}
    def enc(encoder, val):
        try: return int(encoder.transform([str(val).strip()])[0])
        except: return 0
    features = np.array([[
        float(sd.get("temperature",30)), float(sd.get("humidity",60)),
        float(sd.get("moisture",40)),    enc(_soil_enc,sd.get("soil_type","Loamy")),
        enc(_crop_enc,crop.strip()),      float(sd.get("nitrogen",20)),
        float(sd.get("potassium",10)),   float(sd.get("phosphorous",15)),
    ]], dtype=np.float32)
    proba = _model.predict_proba(features)[0]
    top = np.argsort(proba)[::-1][:5]
    seen, recs = set(), []
    for idx in top:
        f = _label_enc.inverse_transform([idx])[0]
        if f not in seen: seen.add(f); recs.append(f)
        if len(recs) >= 3: break
    return recs
```

---

## 5. Full Pipeline (`services/pipeline.py`)

```python
"""
Chains: Crop Prediction → Fertilizer Recommendation → Deal Finder
Public API: run_full_pipeline(soil_data, location), run_fertilizer_pipeline(crop, soil_data, location)
"""
import logging
from typing import Any, Dict, List
logger = logging.getLogger(__name__)

def _predict_crop(soil_data):
    try:
        import predict_server as ps, numpy as np
        X = np.array([ps.build_features(soil_data)], dtype=np.float32)
        proba = ps.model.predict_proba(X)[0]
        sci = ps.label_encoder.inverse_transform([int(np.argmax(proba))])[0]
        return ps.common_name_map.get(sci, sci)
    except Exception as e:
        logger.warning("Crop prediction failed: %s", e)
        return soil_data.get("crop")

def run_full_pipeline(soil_data: Dict[str, Any], location: str = "India") -> Dict[str, Any]:
    result = {"recommended_crop":None,"recommended_fertilizers":[],"best_deals":[],"location":location}
    # Step 1 – Crop
    crop = _predict_crop(soil_data)
    result["recommended_crop"] = crop
    # Step 2 – Fertilizer
    if crop:
        from services.fertilizer_recommender import recommend_fertilizers
        result["recommended_fertilizers"] = recommend_fertilizers(crop, soil_data)
    # Step 3 – Deals
    ferts = result["recommended_fertilizers"] or ["Urea","DAP"]
    from services.deal_finder_agent import find_best_deals
    result["best_deals"] = [d.to_dict() for d in find_best_deals(ferts, location)]
    return result

def run_fertilizer_pipeline(crop: str, soil_data: Dict[str, Any], location: str = "India") -> Dict[str, Any]:
    from services.fertilizer_recommender import recommend_fertilizers
    from services.deal_finder_agent import find_best_deals
    ferts = recommend_fertilizers(crop, soil_data)
    return {"crop":crop,"recommended_fertilizers":ferts,
            "best_deals":[d.to_dict() for d in find_best_deals(ferts or ["Urea","DAP"],location)],"location":location}
```

---

## 6. RAG — Scheme Loader (`rag/scheme_loader.py`)

```python
"""
Loads agriculture_schemes.csv and converts rows into embeddable text + metadata.
"""
import os, csv, logging
from typing import List, Tuple, Dict, Any
logger = logging.getLogger(__name__)
_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_CSV = os.path.join(_ROOT,"agriculture_schemes.csv")

def _safe(val, default=""):
    if val is None: return default
    s = str(val).strip()
    return s if s and s.lower() not in ("nan","none","") else default

def _build_document(row):
    parts = []
    for field, label in [("name","Scheme Name"),("description","Description"),
                          ("benefits","Benefits"),("eligibility_criteria","Eligibility"),
                          ("application_process","Application Process"),("level","Level"),("state","State")]:
        v = _safe(row.get(field))
        if v: parts.append(f"{label}: {v}")
    return "\n".join(parts)

def load_scheme_documents(csv_path=DEFAULT_CSV) -> List[Tuple[str, Dict[str, Any]]]:
    documents = []
    with open(csv_path, newline="", encoding="utf-8") as f:
        for i, row in enumerate(csv.DictReader(f)):
            name = _safe(row.get("name"))
            if not name: continue
            doc = _build_document(row)
            if len(doc.strip()) < 20: continue
            documents.append((doc, {
                "name": name, "doc_id": f"scheme_{i}",
                "description": _safe(row.get("description"))[:500],
                "benefits": _safe(row.get("benefits"))[:300],
                "eligibility": _safe(row.get("eligibility_criteria"))[:300],
                "application_process": _safe(row.get("application_process"))[:300],
                "official_link": _safe(row.get("official_link")),
                "level": _safe(row.get("level"),"central"),
                "state": _safe(row.get("state")),
                "target_gender": _safe(row.get("target_gender")),
                "is_bpl": _safe(row.get("is_bpl"),"f"),
            }))
    logger.info("Loaded %d scheme documents", len(documents))
    return documents
```

---

## 7. RAG — Vector Retriever (`rag/retriever.py`)

```python
"""
ChromaDB-backed vector store for government scheme retrieval using sentence-transformers.
"""
import os, logging
from typing import List, Dict, Any, Optional
logger = logging.getLogger(__name__)

_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VECTOR_DB_PATH  = os.path.join(_ROOT,"vector_db","schemes_db")
COLLECTION_NAME = "agriculture_schemes"
EMBEDDING_MODEL = "all-MiniLM-L6-v2"
_retriever_instance = None

class SchemeRetriever:
    def __init__(self):
        self._ready = False
        self._init()

    def _init(self):
        import chromadb
        from sentence_transformers import SentenceTransformer
        self.client = chromadb.PersistentClient(path=VECTOR_DB_PATH)
        self.embedding_model = SentenceTransformer(EMBEDDING_MODEL)
        existing = [c.name for c in self.client.list_collections()]
        if COLLECTION_NAME in existing:
            self.collection = self.client.get_collection(COLLECTION_NAME)
            self._ready = True
        else:
            self._build_index()

    def _build_index(self):
        from rag.scheme_loader import load_scheme_documents
        docs = load_scheme_documents()
        self.collection = self.client.create_collection(COLLECTION_NAME, metadata={"hnsw:space":"cosine"})
        texts = [d[0] for d in docs]
        metas = [d[1] for d in docs]
        ids   = [m["doc_id"] for m in metas]
        embeddings = self.embedding_model.encode(texts, batch_size=64).tolist()
        for i in range(0, len(texts), 200):
            self.collection.add(
                embeddings=embeddings[i:i+200], documents=texts[i:i+200],
                metadatas=metas[i:i+200], ids=ids[i:i+200])
        self._ready = True

    def search(self, query: str, k: int = 5) -> List[Dict[str, Any]]:
        if not self._ready: return []
        q_emb = self.embedding_model.encode([query])[0].tolist()
        results = self.collection.query(query_embeddings=[q_emb],
            n_results=min(k,self.collection.count()), include=["metadatas","distances"])
        schemes = []
        for meta, dist in zip(results["metadatas"][0], results["distances"][0]):
            schemes.append({**meta, "score": round(1-float(dist),4)})
        return schemes

def get_retriever():
    global _retriever_instance
    if _retriever_instance is None:
        _retriever_instance = SchemeRetriever()
    return _retriever_instance

def retrieve_schemes(query: str, k: int = 5):
    r = get_retriever()
    return r.search(query, k) if r else []
```

---

## 8. RAG — LLM Generator (`rag/generator.py`)

```python
"""
TinyLlama (via Ollama) answer generation for scheme queries.
Falls back to structured text when Ollama is offline.
"""
import logging, requests
from typing import List, Dict, Any
logger = logging.getLogger(__name__)
OLLAMA_URL = "http://localhost:11434"
LLM_MODEL  = "tinyllama"

def _call_ollama(prompt: str, max_tokens=300) -> str:
    r = requests.post(f"{OLLAMA_URL}/api/generate", json={
        "model":LLM_MODEL,"prompt":prompt,"stream":False,
        "options":{"num_predict":max_tokens,"temperature":0.4,"top_p":0.9}
    }, timeout=45)
    return r.json().get("response","").strip()

def _build_scheme_chat_prompt(query, schemes):
    ctx = ""
    for i,s in enumerate(schemes,1):
        ctx += f"\n{i}. {s.get('name','?')}\n"
        if s.get("description"): ctx += f"   Description: {s['description'][:300]}\n"
        if s.get("benefits"):    ctx += f"   Benefits: {s['benefits'][:200]}\n"
        if s.get("eligibility"): ctx += f"   Eligibility: {s['eligibility'][:200]}\n"
    return f"You are an agricultural advisor. A farmer asked: {query}\n\nRelevant schemes:\n{ctx}\n\nAnswer in simple 3-5 sentences:\nAnswer:"

def generate_scheme_answer(query: str, schemes: List[Dict[str, Any]]) -> str:
    try:
        prompt = _build_scheme_chat_prompt(query, schemes)
        return _call_ollama(prompt) or _fallback(query, schemes)
    except requests.exceptions.ConnectionError:
        return _fallback(query, schemes)

def explain_scheme(name: str, description: str, benefits: str) -> str:
    prompt = f"Explain this scheme in simple terms:\nName: {name}\nDescription: {description[:400]}\nBenefits: {benefits[:300]}\nExplanation:"
    try: return _call_ollama(prompt, 200)
    except: return f"The {name} scheme helps farmers. {description[:200]}"

def _fallback(query, schemes):
    if not schemes: return "No schemes found. Try different keywords."
    lines = [f"Top schemes for '{query}':\n"]
    for i,s in enumerate(schemes[:3],1):
        lines.append(f"{i}. **{s.get('name','?')}**")
        if s.get("description"): lines.append(f"   {s['description'][:200]}")
    return "\n".join(lines)
```

---

## 9. Scheme Chatbot (`chatbot/scheme_chatbot.py`)

```python
"""
Full RAG pipeline: query → ChromaDB retrieval → TinyLlama generation.
"""
import logging, sys, os
_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _ROOT not in sys.path: sys.path.insert(0, _ROOT)
from rag.retriever import retrieve_schemes
from rag.generator import generate_scheme_answer
logger = logging.getLogger(__name__)

def scheme_chatbot(query: str, k: int = 5) -> dict:
    """Full RAG pipeline → {answer, sources, schemes}"""
    schemes = retrieve_schemes(query, k=k)
    if not schemes:
        return {"answer":"No relevant schemes found. Try different keywords.","sources":[],"schemes":[]}
    answer = generate_scheme_answer(query, schemes)
    return {"answer":answer,"sources":[s.get("name","") for s in schemes if s.get("name")],"schemes":schemes}
```

---

## 10. Next.js API Routes

### Scheme Chat Proxy (`src/app/api/schemes/chat/route.ts`)

```typescript
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || "http://localhost:8000";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const res = await fetch(`${PYTHON_SERVICE_URL}/schemes/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(50000),
        });
        if (!res.ok) throw new Error(`FastAPI error: ${res.status}`);
        return NextResponse.json(await res.json());
    } catch (err) {
        console.error("Scheme chat proxy error:", err);
        return NextResponse.json({ answer: "AI Scheme Advisor unavailable.", sources: [], schemes: [] });
    }
}
```

---

## 11. Frontend Components

### Navigation Header (`src/components/layout/Header.tsx`)

```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Leaf, Menu, X, BarChart2, Map, Brain, Info, Bot, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

const navLinks = [
    { href: "/predict",    label: "Predict",    icon: Brain    },
    { href: "/schemes",    label: "Schemes",    icon: Building2},
    { href: "/analysis",   label: "Analysis",   icon: BarChart2},
    { href: "/kerala-map", label: "Kerala Map", icon: Map      },
    { href: "/assistant",  label: "Assistant",  icon: Bot      },
    { href: "/about",      label: "About",      icon: Info     },
];

export default function Header() {
    const pathname = usePathname();
    const [isOpen, setIsOpen] = useState(false);
    return (
        <header className="sticky top-0 z-50 backdrop-blur-md bg-background/80 border-b border-border/50">
            <div className="section-container">
                <div className="flex items-center justify-between h-16">
                    <Link href="/" className="flex items-center gap-2 group">
                        <div className="p-1.5 rounded-lg bg-agro-green-500/10 group-hover:bg-agro-green-500/20">
                            <Leaf className="h-5 w-5 text-agro-green-400" />
                        </div>
                        <span className="font-bold text-lg tracking-tight">
                            <span className="gradient-text">Niche</span>Atlas
                        </span>
                    </Link>
                    <nav className="hidden md:flex items-center gap-1">
                        {navLinks.map(({ href, label }) => (
                            <Link key={href} href={href}
                                className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all",
                                    pathname === href ? "bg-agro-green-500/15 text-agro-green-400"
                                                      : "text-muted-foreground hover:text-foreground hover:bg-muted")}>
                                {label}
                            </Link>
                        ))}
                    </nav>
                    <Link href="/predict"
                        className="hidden md:block px-4 py-2 rounded-lg bg-agro-green-500 hover:bg-agro-green-600 text-white text-sm font-semibold">
                        Get Prediction
                    </Link>
                    <button onClick={() => setIsOpen(!isOpen)} className="md:hidden p-2 rounded-lg hover:bg-muted">
                        {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </button>
                </div>
                {isOpen && (
                    <div className="md:hidden py-3 border-t border-border/50">
                        <nav className="flex flex-col gap-1">
                            {navLinks.map(({ href, label, icon: Icon }) => (
                                <Link key={href} href={href} onClick={() => setIsOpen(false)}
                                    className={cn("flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium",
                                        pathname === href ? "bg-agro-green-500/15 text-agro-green-400"
                                                          : "text-muted-foreground hover:bg-muted")}>
                                    <Icon className="h-4 w-4" />{label}
                                </Link>
                            ))}
                        </nav>
                    </div>
                )}
            </div>
        </header>
    );
}
```

### Crop Prediction Form (`src/components/predict/PredictForm.tsx`)

```tsx
"use client";
import { useState, useCallback } from "react";
import { Loader2, MapPin, Thermometer, Droplets, CloudRain, Leaf, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const SOIL_TYPES  = ["Loamy","Sandy loam","Clay","Red loam","Alluvial","Black cotton","Laterite","Sandy"];
const LAND_COVERS = ["Agriculture","Forest","Shrubland","Grassland","Wetland","Urban","Barren"];
const SEASONS     = ["Kharif","Rabi","Zaid","Whole Year"];

export default function PredictForm({ onResults, isLoading, setIsLoading }) {
    const [form, setForm] = useState({
        soilType:"Loamy", landCover:"Agriculture", season:"Kharif",
        locationQuery:"", lat:"10.8505", lon:"76.2711",
        useManualWeather:false, manualTemp:"28", manualHumidity:"75", manualRainfall:"1200",
        useManualNdvi:false, manualNdvi:"0.65", elevation:"300",
    });
    const [weatherFetched, setWeatherFetched] = useState(null);
    const [ndviFetched, setNdviFetched]       = useState(null);
    const [error, setError]                   = useState(null);
    const update = (key, value) => setForm(p => ({...p,[key]:value}));

    const fetchWeather = useCallback(async () => {
        try {
            const url = form.locationQuery
                ? `/api/weather?query=${encodeURIComponent(form.locationQuery)}`
                : `/api/weather?lat=${form.lat}&lon=${form.lon}`;
            const data = await fetch(url).then(r => r.json());
            setWeatherFetched({ temperature:data.weather.temperature,
                humidity:data.weather.humidity, precipitation:data.weather.precipitation*10||100 });
        } catch { setError("Weather fetch failed. Use manual override."); }
    }, [form]);

    const fetchNdvi = useCallback(async () => {
        try {
            const data = await fetch(`/api/ndvi?lat=${form.lat}&lon=${form.lon}`).then(r => r.json());
            setNdviFetched(data.ndvi);
        } catch { setError("NDVI fetch failed. Use manual override."); }
    }, [form.lat, form.lon]);

    const handleSubmit = async (e) => {
        e.preventDefault(); setIsLoading(true); setError(null);
        const temperature = form.useManualWeather ? +form.manualTemp : (weatherFetched?.temperature || +form.manualTemp);
        const humidity    = form.useManualWeather ? +form.manualHumidity : (weatherFetched?.humidity || +form.manualHumidity);
        const rainfall    = form.useManualWeather ? +form.manualRainfall : (weatherFetched?.precipitation || +form.manualRainfall);
        const ndvi        = form.useManualNdvi ? +form.manualNdvi : (ndviFetched || +form.manualNdvi);
        try {
            const res  = await fetch("/api/predict", { method:"POST",
                headers:{"Content-Type":"application/json"},
                body:JSON.stringify({ soilType:form.soilType, landCover:form.landCover,
                    season:form.season, temperature, humidity, rainfall, ndvi,
                    lat:+form.lat, lon:+form.lon, elevation:+form.elevation }) });
            const data = await res.json();
            onResults(data.predictions || data, {temperature,humidity,rainfall}, {ndvi});
        } catch { setError("Prediction failed. Please try again."); }
        finally { setIsLoading(false); }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Field Parameters */}
            <div className="p-5 rounded-xl border border-border bg-card space-y-4">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                    <Leaf className="h-4 w-4 text-agro-green-400" /> Field Parameters
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[["Soil Type","soilType",SOIL_TYPES],["Land Cover","landCover",LAND_COVERS],["Season","season",SEASONS]].map(([label,key,opts]) => (
                        <div key={key}>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{label}</label>
                            <select value={form[key]} onChange={e => update(key,e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none">
                                {opts.map(o => <option key={o}>{o}</option>)}
                            </select>
                        </div>
                    ))}
                </div>
            </div>
            {/* Location */}
            <div className="p-5 rounded-xl border border-border bg-card space-y-4">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-agro-green-400" /> Location
                </h3>
                <input type="text" placeholder="e.g. Thiruvananthapuram, Kerala"
                    value={form.locationQuery} onChange={e => update("locationQuery",e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none" />
                <div className="grid grid-cols-2 gap-3">
                    {[["Latitude","lat"],["Longitude","lon"]].map(([label,key]) => (
                        <div key={key}>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{label}</label>
                            <input type="number" step="0.0001" value={form[key]}
                                onChange={e => update(key,e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none" />
                        </div>
                    ))}
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={fetchWeather}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-agro-green-500/10 text-agro-green-400 text-xs font-medium">
                        <Thermometer className="h-3 w-3" /> Fetch Weather
                    </button>
                    <button type="button" onClick={fetchNdvi}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-agro-green-500/10 text-agro-green-400 text-xs font-medium">
                        <Leaf className="h-3 w-3" /> Fetch NDVI
                    </button>
                </div>
            </div>
            {error && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                    <AlertCircle className="h-4 w-4" />{error}
                </div>
            )}
            <button type="submit" disabled={isLoading}
                className="w-full py-3.5 rounded-xl bg-agro-green-500 hover:bg-agro-green-600 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                {isLoading ? <><Loader2 className="h-4 w-4 animate-spin" />Predicting Crops...</> : "🌾 Predict Best Crops"}
            </button>
        </form>
    );
}
```

---

## 12. Key Configuration Files

### `requirements.txt`
```
fastapi
uvicorn
pydantic
numpy
pandas
scikit-learn
joblib
lightgbm
xgboost
catboost
pytorch-tabnet
chromadb
sentence-transformers
requests
```

### `package.json` (key scripts)
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  }
}
```

### `.env.local`
```
PYTHON_SERVICE_URL=http://localhost:8000
```

---

## Architecture Flow

```
User Browser
    │
    ▼
Next.js Frontend (port 3000)
    │  /api/predict, /api/schemes/*, /api/weather, /api/ndvi
    ▼
FastAPI Python Server (port 8000)
    ├── /predict          → RandomForest model (.joblib)
    ├── /predict/ensemble → TabNet model (.joblib)
    ├── /fertilizer       → services/fertilizer_recommender.py
    ├── /deals            → services/deal_finder_agent.py
    ├── /chat             → services/chat_agent.py → TinyLlama (Ollama)
    ├── /pipeline         → services/pipeline.py (chains all above)
    └── /schemes/*        → rag/ + chatbot/ → ChromaDB + TinyLlama
```
