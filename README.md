# 🌿 AgroIntellect AI

**Lightweight Smart Crop Intelligence Platform**

> The AI-powered agricultural advisory platform India's farmers have always needed — but never had.

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss)](https://tailwindcss.com)
[![LightGBM](https://img.shields.io/badge/LightGBM-ML-green)](https://lightgbm.readthedocs.io)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?logo=fastapi)](https://fastapi.tiangolo.com)

---

## 🎯 Why This Was Built

Indian agriculture employs **58% of the rural workforce**, yet farmers lack access to real-time, data-driven crop advisory. They make million-rupee decisions based on intuition while:

- **₹1.5 Lakh Crore** is lost annually due to poor crop selection
- A **40% yield gap** exists between actual and potential output
- **Less than 5%** of farmers have access to any AI-powered tool
- Decades of satellite imagery, weather feeds, and yield data sit unused in scattered silos

AgroIntellect AI unifies **machine learning + satellite NDVI + real-time weather + 20 years of yield history** into one fast, explainable crop advisory system.

---

## ✨ Features

| Module | Description |
|--------|-------------|
| 🌾 **AI Crop Prediction** | LightGBM model trained on 400+ crop species — returns top 10 recommendations with SHAP feature explanations |
| 📊 **India Yield Analytics** | 20+ year production trend charts across all Indian states and districts |
| 🌿 **Kerala Intelligence** | Growth form distribution, stress tolerance clustering, crop similarity browser |
| 🗺️ **Kerala District Map** | Interactive SVG map of all 14 Kerala districts with agricultural risk indicators |
| 🌦️ **Live Weather** | Real-time weather via Weatherstack API — auto-fetched by location name or coordinates |
| 🛰️ **NDVI Vegetation Index** | Satellite-derived vegetation health score via Open-Meteo / Google Earth Engine |
| ⚡ **Risk Calculator** | Weighted risk score (Rainfall + Temperature + NDVI) with Low/Moderate/High indicator |

---

## 🏗️ Architecture

```
D:\Mainnn\agro-intellect\
├── src/
│   ├── app/
│   │   ├── page.tsx                  ← Landing page (server component)
│   │   ├── predict/                  ← AI Prediction page + client
│   │   ├── analysis/                 ← Yield analytics page + client
│   │   ├── kerala-map/               ← Interactive map page + client
│   │   ├── about/                    ← Technical stack overview
│   │   └── api/
│   │       ├── weather/route.ts      ← Weatherstack API (15min cache)
│   │       ├── ndvi/route.ts         ← Open-Meteo NDVI proxy (1hr cache)
│   │       ├── predict/route.ts      ← FastAPI prediction proxy
│   │       ├── kerala-data/route.ts  ← Kerala CSV server-side parse
│   │       └── india-production/route.ts ← India CSV aggregation
│   ├── components/
│   │   ├── layout/                   ← Header, Footer
│   │   ├── predict/                  ← PredictForm, PredictionResults
│   │   ├── analysis/                 ← ProductionChart, KeralaIntelligence, RiskIndicator
│   │   └── map/KeralaMap.tsx         ← Inline SVG Kerala district map
│   └── lib/
│       ├── utils.ts                  ← cn() utility
│       └── risk-calculator.ts        ← Weighted risk score logic
├── predict_server.py                 ← FastAPI LightGBM prediction service
├── requirements.txt                  ← Python dependencies
└── .env.local                        ← API keys (not committed)
```

**Model files (tracked via Git LFS):**
```
plant_lgbm_model.joblib          ← Trained LightGBM classifier (400+ classes)
plant_label_encoder.joblib       ← LabelEncoder for class names
plant_to_common_mapping.joblib   ← Scientific → common name mapping
```

---

## 🚀 Getting Started

### 1. Clone

```bash
git clone https://github.com/Rahul-K-07/agro-intellect.git
cd agro-intellect
```

### 2. Install Node.js dependencies

```bash
npm install --legacy-peer-deps
```

### 3. Set up environment variables

Create `.env.local` in the project root:

```env
WEATHERSTACK_API_KEY=your_weatherstack_api_key
PYTHON_SERVICE_URL=http://localhost:8000
```

> Get a free Weatherstack API key at [weatherstack.com](https://weatherstack.com)

### 4. Run the Next.js app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## 🤖 AI Prediction Service (Optional — Full LightGBM)

The Next.js app uses a **smart fallback** with rule-based crop recommendations. For full AI predictions, start the Python FastAPI service:

### Install Python dependencies

```bash
pip install -r requirements.txt
```

### Start the prediction server

```bash
python predict_server.py
```

Server runs at `http://localhost:8000`. The `/predict` page automatically switches to AI mode when the service is available.

> **Note:** The `.joblib` model files are tracked via **Git LFS**. Ensure you have Git LFS installed (`git lfs install`) before cloning to download the model files.

---

## 📊 Data Sources

| Dataset | Description |
|---------|-------------|
| `India Agriculture Crop Production.csv` | State-district-crop-year production data (20+ years, all of India) |
| `Crop_dashboard Kerala.csv` | 300+ Kerala crop species with traits, stress tolerance, NDVI, soil, climate |
| [Weatherstack API](https://weatherstack.com) | Real-time weather by city name or lat/lon |
| [Open-Meteo](https://open-meteo.com) | Free weather & P/ET data for NDVI estimation fallback |
| Google Earth Engine | Sentinel-2/MODIS satellite NDVI for precise coordinates |

---

## 🧠 ML Stack

| Component | Technology |
|-----------|-----------|
| Model | **LightGBM** (Gradient Boosted Trees) |
| Classes | **400+ crop species** |
| Features | Soil type, Land cover, Season, Temperature, Humidity, Rainfall, NDVI, Elevation, Solar radiation |
| Explainability | **SHAP** (Top-3 feature contributions per prediction) |
| Calibration | `CalibratedClassifierCV` isotonic regression |
| Clustering | **PCA + K-Means** for Kerala crop similarity |

---

## ⚡ Performance

- ✅ Dev server ready in **~1.96 seconds**
- ✅ **Dynamic imports** for charts, maps, and heavy result components
- ✅ **Server components** by default — client islands only where needed
- ✅ **React.memo** on all chart and map components
- ✅ Weather cached **15 min**, NDVI cached **1 hour**
- ✅ CSV parsing runs **server-side** with in-memory cache

---

## 🗂️ Tech Stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS
- **Charts:** Recharts (lazy loaded)
- **Map:** Inline SVG (self-contained, no external GeoJSON)
- **Backend:** Next.js API Routes (Edge-compatible)
- **ML Service:** FastAPI + Uvicorn (Python)
- **ML Model:** LightGBM + SHAP + scikit-learn
- **Weather:** Weatherstack API
- **NDVI:** Open-Meteo + Google Earth Engine

---

## 📜 License

MIT © 2026 AgroIntellect AI
