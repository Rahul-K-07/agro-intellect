# 🌿 NicheAtlas — Project Overview

> **Lightweight Smart Crop Intelligence Platform**
> The AI-powered agricultural advisory platform India's farmers have always needed — but never had.

---

## 🎯 Objectives

1. **Democratize AI-powered crop advisory** for Indian farmers who currently lack access to data-driven decision-making tools (less than 5% have access to any AI tool).

2. **Eliminate guesswork in crop selection** by recommending the most suitable crops based on real environmental and soil inputs — reducing the ₹1.5 Lakh Crore lost annually due to poor crop selection.

3. **Bridge the 40% yield gap** between actual and potential agricultural output by providing personalized, science-backed recommendations.

4. **Unify scattered data silos** — satellite NDVI imagery, live weather feeds, 20 years of yield history, and soil data — into a single fast and explainable platform.

5. **Make fertilizer procurement smarter and cheaper** by automatically recommending the right fertilizers and finding the best live online prices across Indian agri-stores.

6. **Enable natural-language interaction** so that even non-technical users (farmers, agronomists, extension workers) can query the system in plain English.

7. **Provide region-specific intelligence** — with a dedicated Kerala module covering 300+ local crop species and an interactive 14-district risk map.

---

## 🚧 Problems We Have Solved

| # | Problem | Our Solution |
|---|---------|-------------|
| 1 | **Farmers rely on intuition, not data** — no access to ML-based crop advisory | Built a **LightGBM classifier** trained on 400+ crop species that recommends the top 10 crops for any combination of soil, season, weather, and NDVI inputs |
| 2 | **"Black box" AI — no explanation for recommendations** | Integrated **SHAP explainability** — every prediction shows the top 3 features (e.g., Rainfall, NDVI, Season) that drove the result, with impact direction |
| 3 | **Farmers don't know what fertilizer to use for a given crop** | Built a **RandomForest fertilizer recommender** that takes crop name + soil NPK + environmental data and outputs up to 3 specific fertilizer suggestions |
| 4 | **Fertilizer prices vary wildly — no easy price comparison** | Built a **live Deal Finder** that scrapes IndiaMART, BigHaat, AgroStar, Ugaoo, Amazon India, and Flipkart in real time, ranks deals by a `price × rating` score, and shows Live vs. Cached status with timestamps |
| 5 | **Fragmented data — weather, satellite, and yield data are in separate silos** | Unified **Weatherstack API + Open-Meteo + Google Earth Engine NDVI + 20-year CSV yield data** into a single platform with server-side caching |
| 6 | **No simple interface for non-technical users** | Implemented a **TinyLlama (Ollama) chat agent** that understands natural language, extracts intent, and dispatches to the right module; falls back to rule-based extraction when Ollama is offline |
| 7 | **No regional crop diversity data for Kerala** | Loaded and parsed `Crop_dashboard Kerala.csv` with 300+ Kerala species; built **PCA + K-Means clustering** for crop similarity browsing and stress tolerance analysis |
| 8 | **No geographic risk visualization for planners** | Created an **interactive inline SVG map of all 14 Kerala districts** with a weighted Risk Score (Rainfall + Temperature + NDVI) showing Low / Moderate / High risk zones |
| 9 | **20+ years of India yield data was unusable** | Built a server-side aggregation pipeline over `India Agriculture Crop Production.csv` with Recharts-powered trend charts, filterable by state, district, and crop |
| 10 | **Model files too large for standard Git** | Configured **Git LFS** for `.joblib` files and pushed the full project (including the 46 MB LightGBM model) to GitHub (`Rahul-K-07/agro-intellect`) |
| 11 | **Overconfident ML probability outputs** | Applied **`CalibratedClassifierCV` with isotonic regression** to produce realistic, well-calibrated probability distributions across 400+ classes |
| 12 | **Heavy page loads due to large components** | Used **Next.js dynamic imports + React.memo** on all chart and map components; server components by default — client islands only where strictly needed |

---

## ✨ Feature Summary

| Module | Description |
|--------|-------------|
| 🌾 **AI Crop Prediction** | LightGBM, 400+ species, Top-10 results, SHAP explanations, confidence levels |
| 🤖 **Fertilizer Advisor** | RandomForest recommender using crop + soil NPK + environmental inputs |
| 🛒 **Live Deal Finder** | Real-time price comparison across 6 Indian agri-stores with Live/Cached badge |
| 💬 **AI Chat Agent** | TinyLlama NLP interface (Ollama), rule-based fallback |
| 📊 **India Yield Analytics** | 20+ year production charts, state/district/crop filters |
| 🌿 **Kerala Intelligence** | 300+ crops, stress tolerance clustering, PCA similarity browser |
| 🗺️ **Kerala District Map** | Interactive SVG, 14 districts, agricultural risk indicators |
| 🌦️ **Live Weather** | Weatherstack API, auto-fetched by city or coordinates, 15-min cache |
| 🛰️ **NDVI Index** | Satellite vegetation health via Open-Meteo + Google Earth Engine, 1-hr cache |
| ⚡ **Full Pipeline** | One-shot API: Crop → Fertilizer → Best Deals |

---

## 🧠 ML Stack

| Component | Technology |
|-----------|-----------|
| Primary Model | **LightGBM** (Gradient Boosted Trees) |
| Classes | **400+ crop species** |
| Calibration | `CalibratedClassifierCV` isotonic regression |
| Explainability | **SHAP** (Top-3 feature contributions) |
| Fertilizer Model | **RandomForest Classifier** |
| Clustering | **PCA + K-Means** (Kerala crop similarity) |
| Serving | **FastAPI + Uvicorn** at `localhost:8000` |

---

## 🗂️ Project Structure

```
agro-intellect/
├── src/app/
│   ├── predict/            ← AI Crop Prediction page
│   ├── analysis/           ← Yield analytics + Kerala Intelligence
│   ├── kerala-map/         ← Interactive 14-district map
│   ├── assistant/          ← Chat + Fertilizer + Deals panels
│   └── api/                ← weather / ndvi / predict / kerala-data / india-production
├── src/components/
│   ├── analysis/           ← ProductionChart, KeralaIntelligence, RiskIndicator
│   ├── assistant/          ← ChatPanel, FertilizerPanel, DealsPanel
│   └── map/KeralaMap.tsx   ← SVG district map
├── predict_server.py       ← FastAPI service (all AI endpoints)
├── services/               ← fertilizer_recommender, deal_finder_agent, chat_agent, pipeline
├── *.joblib                ← Trained ML models (Git LFS)
└── public/                 ← CSV datasets
```

---

## 📜 License

MIT © 2026 NicheAtlas
