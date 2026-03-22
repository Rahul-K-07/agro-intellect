# 🌿 NicheAtlas — Complete System Documentation

> **A comprehensive technical reference covering system architecture, use case flows, all modules, backend & frontend internals, data pipeline, and ML engine.**

---

## 📋 Table of Contents

1. [Project Overview](#1-project-overview)
2. [System Architecture](#2-system-architecture)
3. [Use Case Diagram](#3-use-case-diagram)
4. [Data Flow Diagram](#4-data-flow-diagram)
5. [Frontend — Detailed Breakdown](#5-frontend--detailed-breakdown)
6. [Backend — Detailed Breakdown](#6-backend--detailed-breakdown)
7. [Machine Learning Engine](#7-machine-learning-engine)
8. [Feature-by-Feature Analysis](#8-feature-by-feature-analysis)
9. [Data Sources & Schema](#9-data-sources--schema)
10. [Risk Calculation Algorithm](#10-risk-calculation-algorithm)
11. [API Reference](#11-api-reference)
12. [Technology Stack Summary](#12-technology-stack-summary)

---

## 1. Project Overview

**NicheAtlas** is a full-stack intelligent agricultural advisory platform built specifically for Indian farming conditions. It combines real-time satellite data, live weather feeds, 20+ years of crop production history, and a trained LightGBM machine learning model to deliver data-driven crop recommendations to farmers and agricultural planners.

### 🎯 Problem Statement

| Problem | Scale |
|---------|-------|
| Annual losses due to poor crop selection | **₹1.5 Lakh Crore** |
| Yield gap (actual vs. potential) | **40%** |
| Farmers with access to AI advisory tools | **< 5%** |
| Scattered agricultural data going unused | Decades of satellite + weather + yield records |

### 🏆 Solution

NicheAtlas unifies:
- **LightGBM ML model** trained on 400+ plant species
- **Real-time weather** (Weatherstack API)
- **NDVI vegetation health** (Open-Meteo + coordinate-based biome model)
- **20+ year India crop production dataset**
- **300+ Kerala crop species dataset** with traits and stress tolerance
- **Interactive district maps** with risk overlays

---

## 2. System Architecture

```mermaid
graph TB
    subgraph USER["👤 User / Farmer"]
        B[Browser at localhost:3000]
    end

    subgraph FRONTEND["🖥️ Frontend — Next.js 15 App Router"]
        P1[Landing Page<br/>/page.tsx]
        P2[AI Prediction Page<br/>/predict]
        P3[Yield Analytics Page<br/>/analysis]
        P4[Kerala Map Page<br/>/kerala-map]
        P5[About Page<br/>/about]
    end

    subgraph NEXTAPI["⚡ Next.js API Routes — Backend Layer"]
        A1[/api/predict<br/>POST — LightGBM proxy + fallback]
        A2[/api/weather<br/>GET — Weatherstack, 15min cache]
        A3[/api/ndvi<br/>GET — Open-Meteo + biome model]
        A4[/api/kerala-data<br/>GET — Kerala CSV parser]
        A5[/api/india-production<br/>GET — India CSV aggregator]
    end

    subgraph PYTHON["🐍 Python FastAPI Service — AI Engine"]
        PY1[predict_server.py<br/>POST /predict]
        PY2[LightGBM Model<br/>plant_lgbm_model.joblib]
        PY3[Label Encoder<br/>plant_label_encoder.joblib]
        PY4[Common Name Map<br/>plant_to_common_mapping.joblib]
        PY5[SHAP Explainer<br/>TreeExplainer]
    end

    subgraph EXTERNAL["🌐 External APIs"]
        E1[Weatherstack API]
        E2[Open-Meteo API]
        E3[Google Earth Engine]
    end

    subgraph DATA["📂 Local Data Files"]
        D1[India Agriculture Crop Production.csv<br/>20+ years, all states & districts]
        D2[Crop_dashboard Kerala.csv<br/>300+ Kerala plant species]
    end

    B --> FRONTEND
    P2 --> A1
    P2 --> A2
    P2 --> A3
    P3 --> A5
    P4 --> A4
    A1 -->|Primary| PY1
    A1 -->|Fallback: rule-based| A1
    A2 --> E1
    A3 --> E2
    A3 -.->|Future| E3
    A4 --> D2
    A5 --> D1
    PY1 --> PY2
    PY2 --> PY3
    PY2 --> PY4
    PY1 --> PY5
```

### Architecture Layers

| Layer | Technology | Responsibility |
|-------|-----------|----------------|
| **Presentation** | Next.js 15 App Router (TSX) | UI, routing, client state |
| **API Gateway** | Next.js API Routes (Edge/Node) | Proxying, caching, CSV parsing |
| **AI Inference** | FastAPI + Python (Uvicorn) | LightGBM prediction, SHAP |
| **ML Models** | LightGBM + scikit-learn | Classification, calibration |
| **External Data** | Weatherstack, Open-Meteo | Live weather, NDVI proxy |
| **Static Data** | PapaParse + CSV files | India production + Kerala crops |

---

## 3. Use Case Diagram

```mermaid
graph LR
    subgraph ACTORS["Actors"]
        F[👨‍🌾 Farmer / User]
        A[🔧 Admin / Developer]
    end

    subgraph SYSTEM["NicheAtlas System"]
        UC1([Get AI Crop Recommendations])
        UC2([View Live Weather])
        UC3([Check NDVI Vegetation Health])
        UC4([Calculate Agricultural Risk])
        UC5([Browse India Yield Analytics])
        UC6([Explore Kerala Crop Intelligence])
        UC7([View Kerala District Map])
        UC8([Filter Crops by Traits])
        UC9([Explore Stress Tolerance Clusters])
        UC10([Start Python AI Server])
        UC11([Monitor Model Health])
    end

    F --> UC1
    F --> UC2
    F --> UC3
    F --> UC4
    F --> UC5
    F --> UC6
    F --> UC7
    UC6 --> UC8
    UC6 --> UC9
    UC1 --> UC2
    UC1 --> UC3
    UC1 --> UC4
    A --> UC10
    A --> UC11
```

### Use Case Descriptions

| Use Case | Actor | Pre-condition | Steps | Output |
|----------|-------|---------------|-------|--------|
| **Get AI Crop Recommendations** | Farmer | App running | 1. Enter soil, season, temp, rainfall, NDVI. 2. Submit form. | Top 10 crops with probability, confidence, SHAP explanation |
| **View Live Weather** | Farmer | Internet connected | 1. Type city name or use coordinates. | Temperature, humidity, wind, UV index, cloud cover |
| **Check NDVI** | Farmer | GPS coordinates | 1. Enter latitude & longitude. | NDVI score (0–1), vegetation health label |
| **Calculate Risk** | Farmer | Weather + NDVI data | 1. Risk computed automatically from inputs. | Risk score (0–100), level: Low/Moderate/High, recommendation |
| **India Yield Analytics** | Farmer | — | 1. Select state + crop. 2. View charts. | Year-wise production trends, top crops, area/yield charts |
| **Kerala Crop Intelligence** | Farmer | — | 1. Browse growth form charts. 2. Filter stress clusters. | Crop distribution, trait clusters, category counts |
| **Kerala District Map** | Farmer | — | 1. Navigate to map page. | SVG district map with 14 districts + risk indicators |
| **Start Python AI Server** | Admin | Python + dependencies installed | 1. Run `python predict_server.py`. | FastAPI at :8000 with LightGBM model loaded |

---

## 4. Data Flow Diagram

```mermaid
sequenceDiagram
    participant User
    participant NextJS as Next.js Frontend
    participant PredictAPI as /api/predict
    participant WeatherAPI as /api/weather
    participant NDVIAPI as /api/ndvi
    participant FastAPI as Python FastAPI :8000
    participant LightGBM as LightGBM Model
    participant Weatherstack as Weatherstack API
    participant OpenMeteo as Open-Meteo API

    User->>NextJS: Open /predict page
    User->>WeatherAPI: GET /api/weather?query=Kochi
    WeatherAPI->>Weatherstack: Fetch current weather (cached 15min)
    Weatherstack-->>WeatherAPI: temp, humidity, precip, wind...
    WeatherAPI-->>NextJS: Structured weather JSON

    User->>NDVIAPI: GET /api/ndvi?lat=10.5&lon=76.2
    NDVIAPI->>OpenMeteo: Fetch precipitation + ET0 (cached 1hr)
    OpenMeteo-->>NDVIAPI: P/ET ratio data
    NDVIAPI-->>NextJS: NDVI score + health label

    User->>NextJS: Fill form and click "Predict"
    NextJS->>PredictAPI: POST /api/predict {soil, season, temp, ...}
    
    alt Python service running
        PredictAPI->>FastAPI: POST /predict (10s timeout)
        FastAPI->>LightGBM: model.predict_proba(features)
        LightGBM-->>FastAPI: Probability array [400+ classes]
        FastAPI->>FastAPI: SHAP TreeExplainer (top 3 crops)
        FastAPI-->>PredictAPI: Top 10 crops + SHAP factors
        PredictAPI-->>NextJS: {predictions, source: "lightgbm"}
    else Python service unavailable
        PredictAPI->>PredictAPI: generateMockPredictions()
        PredictAPI-->>NextJS: {predictions, source: "fallback", message}
    end

    NextJS->>NextJS: calculateRisk(rainfall, temp, ndvi)
    NextJS-->>User: Results: crops + risk + weather + NDVI
```

---

## 5. Frontend — Detailed Breakdown

### 5.1 Application Pages

#### 🏠 Landing Page — `/` (`src/app/page.tsx`)
The main entry point of the application, a **server component** (~25KB of TSX). Contains:
- **Hero Section**: Full-screen animated banner with tagline and CTA buttons
- **Feature Overview**: Cards showing all platform capabilities (Crop AI, Analytics, Map, Weather, NDVI, Risk)
- **Navigation Links**: Direct access to all platform modules
- **Statistics Banner**: Key metrics (400+ crops, 20+ years data, 14 districts)

#### 🤖 AI Prediction Page — `/predict` (`src/app/predict/`)
The flagship module. Split into:
- **`page.tsx`** *(server)* — Wrapper, metadata, dynamic import of client
- **`PredictClient.tsx`** *(client)* — Full interactive form

  **Form Fields:**
  | Field | Type | Options / Range |
  |-------|------|----------------|
  | Soil Type | Select | Loamy, Sandy loam, Clay, Red loam, Alluvial, Black cotton, Laterite, Sandy |
  | Land Cover | Select | Agriculture, Forest, Shrubland, Grassland, Wetland, Urban, Barren |
  | Season | Select | Kharif, Rabi, Zaid, Whole Year, Perennial |
  | Temperature | Slider/Number | 15–45°C |
  | Humidity | Slider/Number | 0–100% |
  | Rainfall | Slider/Number | 0–3000mm |
  | NDVI | Slider/Number | 0–1 |
  | Elevation | Number | Default 300m |

  **Weather Auto-Fill**: City name or lat/lon → auto-populates temperature, humidity

  **Result Display:**
  - Top 10 recommended crops in ranked cards
  - Probability bars with percentage
  - Confidence badge: `High` (≥50%) | `Moderate` (≥20%) | `Low` (<20%)
  - SHAP feature explanations (top 3 factors per crop)
  - Source indicator: AI (LightGBM) or Rule-Based (Fallback)
  - Risk score widget (Low 🟢 / Moderate 🟡 / High 🔴)

#### 📊 Analysis Page — `/analysis` (`src/app/analysis/`)
- **`page.tsx`** *(server)* — Layout, title
- **`AnalysisClient.tsx`** *(client)* — Interactive analytics dashboard

  **Sub-modules:**
  1. **Production Trends Chart** — Year-wise production/area/yield per state+crop (Recharts LineChart, lazy loaded)
  2. **Top Crops Bar Chart** — Top 15 crops by production volume for selected state
  3. **Kerala Intelligence Panel** — Growth form distribution + stress tolerance clusters (from Kerala CSV)
  4. **Risk Indicator** — Visual risk summary based on current inputs

#### 🗺️ Kerala Map Page — `/kerala-map` (`src/app/kerala-map/`)
- **`page.tsx`** *(server)* — Route definition
- **`KeralaMapClient.tsx`** *(client)* — Dynamic import of SVG map

  Features:
  - Inline SVG rendering of all **14 Kerala districts**
  - District-level hover interaction
  - Color-coded agricultural risk overlay
  - No external GeoJSON dependencies (fully self-contained)

#### ℹ️ About Page — `/about`
- Technical stack overview
- Team/project context
- Architecture notes for developers

---

### 5.2 Components

```
src/components/
├── layout/
│   ├── Header.tsx          — Navigation bar, logo, route links, mobile menu
│   └── Footer.tsx          — Attribution, links
├── predict/
│   ├── PredictForm.tsx     — Input form with validation and weather auto-fill
│   └── PredictionResults.tsx — Crop cards, SHAP display, confidence badges
├── analysis/
│   ├── ProductionChart.tsx — Recharts wrapper (lazy loaded, React.memo)
│   ├── KeralaIntelligence.tsx — Kerala CSV data charts
│   └── RiskIndicator.tsx   — Visual risk gauge
├── map/
│   └── KeralaMap.tsx       — Full inline SVG Kerala district map
└── ui/
    └── (shadcn UI primitives — buttons, cards, etc.)
```

### 5.3 Frontend Architecture Patterns

| Pattern | Where Used | Purpose |
|---------|-----------|---------|
| **Server Components** | `page.tsx` files | Zero JS bundle overhead for static shells |
| **Client Islands** | `*Client.tsx` files | Interactive forms, charts, maps |
| **Dynamic Imports** | Charts, KeralaMap | Lazy loading — reduces initial bundle |
| **React.memo** | `ProductionChart`, `KeralaMap` | Prevents re-render on parent state change |
| **Optimistic Cache** | API routes | `stale-while-revalidate` headers |

---

## 6. Backend — Detailed Breakdown

### 6.1 Next.js API Routes

All routes live in `src/app/api/` and are served by Next.js itself (no separate Node server needed).

---

#### 📡 `POST /api/predict` — AI Crop Prediction Proxy

**Runtime:** Node.js  
**File:** `src/app/api/predict/route.ts`

**Request Body:**
```json
{
  "soilType": "Loamy",
  "landCover": "Agriculture",
  "season": "Kharif",
  "temperature": 28,
  "humidity": 75,
  "rainfall": 1200,
  "ndvi": 0.6,
  "elevation": 300,
  "solarRadiation": 5.5
}
```

**Logic Flow:**
```
1. Validate required fields (soilType, season, temperature)
2. Try → POST to Python FastAPI at PYTHON_SERVICE_URL/predict (10s timeout)
3. If success → return LightGBM predictions
4. If fail → generateMockPredictions() (rule-based fallback)
```

**Fallback Rule-Based System:**
Uses weighted base probabilities for 10 Kerala crops, adjusted by:
- `season` → Rice probability ↑ in Kharif
- `rainfall > 1000mm` → Coconut probability ↑
- `temperature > 24°C` → Banana probability ↑
- `ndvi > 0.6` → Tea probability ↑
- `soilType === "Loamy"` → Coffee probability ↑

Probabilities are then **normalized** (sum = 1) and sorted descending.

---

#### 🌤️ `GET /api/weather` — Live Weather Data

**Runtime:** Edge (fastest, globally distributed)  
**File:** `src/app/api/weather/route.ts`  
**Cache:** 15 minutes (`revalidate: 900`)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `query` | string | City name (e.g. `Kochi`) |
| `lat` | float | Latitude (alternative to query) |
| `lon` | float | Longitude (alternative to query) |

**Response:**
```json
{
  "location": { "name": "Kochi", "region": "Kerala", "country": "India", "lat": 9.93, "lon": 76.26 },
  "weather": {
    "temperature": 29,
    "feelsLike": 34,
    "humidity": 82,
    "windSpeed": 15,
    "pressure": 1010,
    "precipitation": 2.3,
    "uvIndex": 8,
    "visibility": 10,
    "cloudCover": 65,
    "description": "Partly Cloudy",
    "icon": "https://...",
    "observedAt": "11:00 AM"
  }
}
```

---

#### 🛰️ `GET /api/ndvi` — Vegetation Index (NDVI)

**Runtime:** Node.js  
**File:** `src/app/api/ndvi/route.ts`  
**Cache:** 1 hour (`revalidate: 3600`)

**NDVI Estimation Method:**
1. **Primary**: Calls Open-Meteo for `precipitation_sum` and `et0_fao_evapotranspiration`
   - `NDVI ≈ 0.2 + (P/ET) × 0.06`  (clamped 0.05–0.9)
2. **Fallback Biome Model**: Coordinate-based estimate
   - Kerala (8°N–12.8°N, 74.8°E–77.4°E) → `0.55 + sin(lat × 0.4) × 0.12`
   - Other India → `0.4 + normalized_lat × 0.2`

**NDVI Labels:**
| NDVI Range | Label | Meaning |
|-----------|-------|---------|
| > 0.6 | **High** 🟢 | Dense, healthy vegetation |
| 0.3 – 0.6 | **Moderate** 🟡 | Moderate vegetation |
| < 0.3 | **Low** 🔴 | Sparse or stressed crops |

---

#### 📈 `GET /api/india-production` — India Crop Production Analytics

**Runtime:** Node.js  
**File:** `src/app/api/india-production/route.ts`  
**Caching:** In-memory module-level cache (loaded once per server restart)

**Actions (via `?action=` query param):**

| Action | Description | Response |
|--------|-------------|---------|
| `states` | List all unique states | `{ data: string[] }` |
| `years` | List all unique years | `{ data: string[] }` |
| `crops` | List crops (optionally filtered by state) | `{ data: string[] }` |
| `trends` | Year-wise production+area+yield aggregation | `{ data: TrendPoint[] }` |
| `top-crops` | Top 15 crops by total production | `{ data: CropStat[] }` |

**CSV Parsing:** Uses **PapaParse** with header mapping. Parses `India Agriculture Crop Production.csv` (~30MB, 20+ years, all states, all crops).

---

#### 🌿 `GET /api/kerala-data` — Kerala Crop Intelligence

**Runtime:** Node.js  
**File:** `src/app/api/kerala-data/route.ts`  
**Caching:** In-memory module-level cache

**Actions:**

| Action | Description |
|--------|-------------|
| `list` | Return filtered crops (with limit param) |
| `summary` | Count of vegetables, fruits, medicinal, commercial, ornamental, fodder |
| `growth-forms` | Top 12 growth form distribution counts |
| `stress-clusters` | Top 10 stress tolerance groups with representative crops |

**Filter Parameters:**
| Param | Description |
|-------|-------------|
| `growthForm` | Filter by stem/growth form string |
| `stressTolerance` | Filter by stress tolerance label |
| `category` | One of: `vegetable`, `fruit`, `medicinal`, `commercial`, `ornamental`, `fodder` |
| `season` | Filter by growing season |
| `limit` | Max results (default: 100) |

---

### 6.2 Python FastAPI Service

**File:** `predict_server.py`  
**Framework:** FastAPI + Uvicorn  
**Port:** 8000  
**CORS:** Allows `localhost:3000` and `localhost:3001`

#### Startup
On startup, loads three joblib files:
```python
model         = joblib.load("../plant_lgbm_model.joblib")
label_encoder = joblib.load("../plant_label_encoder.joblib")
common_name_map = joblib.load("../plant_to_common_mapping.joblib")
```

#### Feature Encoding
Raw string inputs are converted to numeric codes via lookup maps:

| Feature | Encoding |
|---------|---------|
| `soil_type` | Loamy=0, Sandy loam=1, Clay=2, Red loam=3, Alluvial=4, Black cotton=5, Laterite=6, Sandy=7 |
| `land_cover` | Agriculture=0, Forest=1, Shrubland=2, Grassland=3, Wetland=4, Urban=5, Barren=6 |
| `season` | Kharif=0, Rabi=1, Zaid=2, Whole Year=3, Perennial=4 |
| `temperature` | Float |
| `humidity` | Float |
| `rainfall` | Float |
| `ndvi` | Float (0–1) |
| `elevation` | Float (default 300m) |
| `solar_radiation` | Float (default 5.5 kWh/m²) |

#### Prediction Endpoint `POST /predict`
```
1. Encode input features → 9-element float32 array
2. model.predict_proba(X) → probability array (one per class, 400+ values)
3. Sort descending → take top 10 indices
4. label_encoder.inverse_transform(idx) → scientific name
5. common_name_map[sci_name] → common name
6. get_shap_factors() for top 3 results (TreeExplainer)
7. Assign confidence badge and return PredictResponse
```

#### Health Check `GET /health`
```json
{ "status": "ok", "model_loaded": true, "classes": 432 }
```

---

## 7. Machine Learning Engine

### 7.1 Model Overview

| Property | Value |
|----------|-------|
| **Algorithm** | LightGBM (Gradient Boosted Decision Trees) |
| **Task** | Multi-class classification |
| **Classes** | 400+ plant/crop species |
| **Calibration** | `CalibratedClassifierCV` — isotonic regression |
| **Output** | Calibrated probability per class (sums to 1.0) |
| **Explainability** | SHAP `TreeExplainer` |

### 7.2 Input Features (9 total)

```
┌─────────────────────┬─────────────────────────────────────────────────┐
│ Feature             │ Type & Description                              │
├─────────────────────┼─────────────────────────────────────────────────┤
│ soil_type           │ Categorical (8 types) — encoded as integer 0-7  │
│ land_cover          │ Categorical (7 types) — encoded as integer 0-6  │
│ season              │ Categorical (5 types) — encoded as integer 0-4  │
│ temperature         │ Float — ambient temperature in °C               │
│ humidity            │ Float — relative humidity (%)                   │
│ rainfall            │ Float — annual rainfall in mm                   │
│ ndvi                │ Float — vegetation index (0–1)                  │
│ elevation           │ Float — elevation above sea level (m)           │
│ solar_radiation     │ Float — solar radiation (kWh/m²/day)            │
└─────────────────────┴─────────────────────────────────────────────────┘
```

### 7.3 Model Files

| File | Size | Description |
|------|------|-------------|
| `plant_lgbm_model.joblib` | ~45.5 MB | Calibrated LightGBM classifier |
| `plant_label_encoder.joblib` | ~9 KB | `LabelEncoder` — index ↔ scientific name |
| `plant_to_common_mapping.joblib` | ~15 KB | `dict` — scientific name → common name |

### 7.4 SHAP Explainability

For the **top 3 predicted crops**, a `shap.TreeExplainer` is computed:
- Builds a feature vector from the input
- Computes SHAP values across all classes
- Averages absolute SHAP values across classes
- Returns top-N feature contributions with direction (positive/negative impact)

```
Input: [soil=0, land=0, season=0, temp=28.0, hum=75.0, rain=1200, ndvi=0.6, elev=300, solar=5.5]
SHAP → Feature contributions:
  Season: +0.42 (positive)
  Rainfall: +0.31 (positive)
  NDVI: -0.12 (negative)
```

### 7.5 Confidence Thresholds

| Probability | Confidence Badge |
|-------------|-----------------|
| ≥ 50% | 🟢 **High** |
| 20% – 49% | 🟡 **Moderate** |
| < 20% | 🔴 **Low** |

---

## 8. Feature-by-Feature Analysis

### 🌾 Feature 1: AI Crop Prediction

**How it works:**
1. User fills form with agronomic parameters
2. Frontend optionally auto-fetches weather (temperature, humidity) from city name
3. NDVI is auto-estimated from coordinates or manually entered
4. On submit: `POST /api/predict` is called
5. Route tries Python FastAPI (10s timeout) — falls back to rule-based if unavailable
6. Results displayed as ranked cards with probability, SHAP, and confidence

**Unique aspects:**
- Dual-mode: **AI** (LightGBM) when Python is running, **Rule-based** when offline
- SHAP factors explain *why* each crop was recommended
- Both scientific and common names displayed
- Handles 400+ crop species

---

### 🌦️ Feature 2: Live Weather Integration

**How it works:**
- User types a city name (e.g., "Kochi") or provides lat/lon
- `GET /api/weather?query=Kochi` is called (Edge runtime for speed)
- Weatherstack API returns current conditions
- Response is cached for **15 minutes** at CDN level
- Temperature and humidity values auto-populate the prediction form

**Displayed metrics:** Temperature, Feels Like, Humidity, Wind Speed, Pressure, Precipitation, UV Index, Visibility, Cloud Cover, Weather Icon

---

### 🛰️ Feature 3: NDVI Vegetation Health

**How it works:**
- User provides GPS coordinates (or they're auto-detected)
- `GET /api/ndvi?lat=X&lon=Y` attempts Open-Meteo P/ET ratio
- Falls back to biome-based coordinate model for Kerala region
- Cached for **1 hour**
- NDVI value auto-fills prediction form

**Importance:**
- NDVI (Normalized Difference Vegetation Index) is the most important satellite-derived feature for crop suitability
- Value 0–1: Higher = healthier/denser vegetation
- Directly influences LightGBM prediction probabilities

---

### ⚡ Feature 4: Agricultural Risk Calculator

**How it works (pure client-side, no API call):**
- Runs `calculateRisk()` from `src/lib/risk-calculator.ts`
- Uses three weighted components:

```
Risk Score (0–100) = Rainfall Risk (0–40) + Temperature Risk (0–35) + NDVI Risk (0–25)
```

**Component formulas:**
- **Rainfall Risk** = `min(40, |rainfall - 1200| / 1200 × 60)`
- **Temperature Risk** = `min(35, |temperature - 27| × 5)`
- **NDVI Risk** = `min(25, (1 - ndvi) × 30)`

**Risk Levels:**
| Score | Level | Color | Action |
|-------|-------|-------|--------|
| 0–30 | Low 🟢 | Green | Standard management |
| 31–65 | Moderate 🟡 | Amber | Monitor, consider irrigation |
| 66–100 | High 🔴 | Red | Drought-resistant varieties, delay planting |

---

### 📊 Feature 5: India Yield Analytics

**How it works:**
- `GET /api/india-production` parses `India Agriculture Crop Production.csv` (~30MB)
- In-memory cache used after first load
- State + Crop filters dynamically query the cached dataset
- Results rendered as interactive Recharts line/bar charts (dynamically imported)

**Chart types:**
- **Production Trends** — Year-wise total production (tonnes) and cultivated area (ha)
- **Top Crops** — Horizontal bar chart of top 15 crops by production
- **Yield/Ha** — Calculated as `total_production / total_area`

**Data span:** 20+ years, all Indian states, all major crop types

---

### 🌿 Feature 6: Kerala Crop Intelligence

**How it works:**
- `GET /api/kerala-data` parses the Kerala CSV
- Multiple sub-views are available:

**Growth Form Distribution:**
- Groups 300+ crops by stem/growth form (Tree, Shrub, Herb, Climber, etc.)
- Bar chart of top 12 forms
- Helps farmers understand crop structure diversity

**Stress Tolerance Clustering:**
- Groups crops by primary stress tolerance (Drought, Flood, Salt, Heat, etc.)
- Shows how many crops tolerate each stress type + sample crop names

**Category Summary:**
- Count of Vegetables / Fruits / Medicinal / Commercial / Ornamental / Fodder crops

**Crop Filtering:**
- Filter by growth form, stress tolerance, category, or season
- Returns filtered list with scientificName, commonName, soilType, NDVI, etc.

---

### 🗺️ Feature 7: Kerala District Map

**How it works:**
- Pure inline SVG — no external GeoJSON, Leaflet, or Mapbox required
- All 14 Kerala districts rendered with accurate boundary paths
- District-level hover effect highlights the district
- Color overlay indicates agricultural risk level
- Dynamic import to avoid blocking initial page load

**Districts covered:**
Thiruvananthapuram, Kollam, Pathanamthitta, Alappuzha, Kottayam, Idukki, Ernakulam, Thrissur, Palakkad, Malappuram, Kozhikode, Wayanad, Kannur, Kasaragod

---

## 9. Data Sources & Schema

### Dataset 1: India Agriculture Crop Production

| Property | Value |
|----------|-------|
| File | `India Agriculture Crop Production.csv` |
| Size | ~30 MB |
| Rows | 300,000+ records |
| Columns | State, District, Crop, Year, Season, Area (Ha), Production (Mt), Yield (Kg/Ha) |
| Years | 1997–2020+ |
| States | All 29+ Indian states |

### Dataset 2: Kerala Crop Dashboard

| Property | Value |
|----------|-------|
| File | `Crop_dashboard Kerala.csv` |
| Rows | 300+ plant species |
| Key columns | Plant (scientific), Common Name, Growth Form, Stress Tolerance, Vegetable/Fruit/Medicinal/Commercial/Ornamental/Fodder flags, Soil Type, Rainfall, Season, Temperature, Humidity, NDVI, Land Cover, pH, Elevation |

### External APIs

| API | Purpose | Cache | Key |
|-----|---------|-------|-----|
| [Weatherstack](https://weatherstack.com) | Real-time weather | 15 min | `WEATHERSTACK_API_KEY` in `.env.local` |
| [Open-Meteo](https://open-meteo.com) | P/ET for NDVI proxy | 1 hour | None (free, no key) |
| Google Earth Engine | Precise NDVI (future) | — | Requires service account |

---

## 10. Risk Calculation Algorithm

```typescript
// src/lib/risk-calculator.ts

function calculateRisk({ rainfall, temperature, ndvi, normalRainfall = 1200, normalTemp = 27 }) {

  // Component 1: Rainfall deviation (0–40 points)
  const rainDev = |rainfall - normalRainfall| / normalRainfall
  const rainfallRisk = min(40, rainDev × 60)

  // Component 2: Temperature anomaly (0–35 points)
  const tempDev = |temperature - 27|
  const temperatureRisk = min(35, tempDev × 5)

  // Component 3: Vegetation health (0–25 points)
  // Low NDVI = stressed crops = higher risk
  const ndviRisk = min(25, (1 - ndvi) × 30)

  // Total weighted risk score
  const score = round(rainfallRisk + temperatureRisk + ndviRisk)

  // Map to level
  if score ≤ 30  → "Low"     | Standard management
  if score ≤ 65  → "Moderate" | Monitor + irrigate
  if score > 65  → "High"    | Delay planting, drought-resistant crops
}
```

**Example calculations:**

| Scenario | Rainfall | Temp | NDVI | Score | Level |
|----------|---------|------|------|-------|-------|
| Ideal Kerala May | 1200mm | 27°C | 0.70 | 7 | 🟢 Low |
| Drought year | 500mm | 35°C | 0.25 | 40+40+22 = **102** → 65 cap | 🔴 High |
| Moderate stress | 900mm | 30°C | 0.45 | 18+15+16 = **49** | 🟡 Moderate |

---

## 11. API Reference

| Method | Route | Runtime | Cache | Auth |
|--------|-------|---------|-------|------|
| POST | `/api/predict` | Node.js | None | None |
| GET | `/api/weather?query=` | Edge | 15 min | Weatherstack key |
| GET | `/api/ndvi?lat=&lon=` | Node.js | 1 hour | None |
| GET | `/api/kerala-data?action=` | Node.js | In-memory | None |
| GET | `/api/india-production?action=` | Node.js | In-memory | None |
| POST | `localhost:8000/predict` | Python | None | None (local) |
| GET | `localhost:8000/health` | Python | None | None (local) |

---

## 12. Technology Stack Summary

### Frontend
| Technology | Version | Role |
|-----------|---------|------|
| **Next.js** | 15.1.6 | App Router framework |
| **TypeScript** | 5 | Type safety |
| **Tailwind CSS** | 3 | Utility-first styling |
| **Recharts** | Latest | Interactive charts (lazy loaded) |
| **React** | 19 | UI library |

### Backend (Node.js)
| Technology | Role |
|-----------|------|
| **Next.js API Routes** | API gateway, CSV parsing, external API proxy |
| **PapaParse** | Server-side CSV parsing (`Papa.parse`) |
| **Edge Runtime** | Weather API route (globally distributed) |

### Backend (Python AI)
| Technology | Role |
|-----------|------|
| **FastAPI** | REST API framework |
| **Uvicorn** | ASGI server |
| **LightGBM** | Gradient boosted tree classifier |
| **scikit-learn** | `CalibratedClassifierCV`, `LabelEncoder` |
| **SHAP** | TreeExplainer for feature attributions |
| **joblib** | Model serialization / deserialization |
| **NumPy** | Feature array computation |
| **Pydantic** | Request validation schemas |

### Infrastructure / DevOps
| Tool | Role |
|------|------|
| **Git LFS** | Large model file storage (`.joblib` files) |
| **GitHub** | Source code hosting |
| **`.env.local`** | Secret management (API keys) |
| **`npm run dev`** | Next.js development server (port 3000) |
| **`python predict_server.py`** | AI service (port 8000) |

---

*Documentation generated: February 2026 — NicheAtlas v1.0*
