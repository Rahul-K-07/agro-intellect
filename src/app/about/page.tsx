import type { Metadata } from "next";
import { Leaf, Brain, Satellite, Database, Globe, BarChart2, Code, Shield } from "lucide-react";

export const metadata: Metadata = {
    title: "About",
    description: "Learn about the NicheAtlas platform, its technical architecture, data sources, and AI methodology.",
};

const techStack = [
    {
        category: "Machine Learning",
        icon: Brain,
        color: "from-agro-green-500/20 to-agro-green-700/10",
        iconColor: "text-agro-green-400",
        items: [
            { name: "RandomForest", desc: "Ensemble of decision trees for multi-class crop classification (400+ species)." },
            { name: "SHAP Explainability", desc: "SHapley Additive exPlanations for interpreting top-3 feature contributions." },
            { name: "Probability Calibration", desc: "CalibratedClassifierCV isotonic regression for realistic confidence scores." },
            { name: "PCA + K-Means", desc: "Crop trait clustering for Kerala similarity analysis." },
        ],
    },
    {
        category: "Remote Sensing",
        icon: Satellite,
        color: "from-blue-500/20 to-blue-700/10",
        iconColor: "text-blue-400",
        items: [
            { name: "NDVI Index", desc: "Normalized Difference Vegetation Index — satellite-derived measure of vegetation health." },
            { name: "Google Earth Engine", desc: "GEE Sentinel-2/MODIS datasets for 30-day NDVI averages." },
            { name: "Open-Meteo Proxy", desc: "Fallback P/ET ratio-based NDVI estimation when GEE auth is unavailable." },
        ],
    },
    {
        category: "Weather & APIs",
        icon: Globe,
        color: "from-cyan-500/20 to-cyan-700/10",
        iconColor: "text-cyan-400",
        items: [
            { name: "Weatherstack API", desc: "Real-time weather by city name or lat/lon: temperature, humidity, rainfall, UV." },
            { name: "Manual Override", desc: "When APIs fail, users can manually enter weather and NDVI values." },
            { name: "Edge Caching", desc: "Weather cached 15 min, NDVI 1 hour via Next.js Cache-Control headers." },
        ],
    },
    {
        category: "Data Sources",
        icon: Database,
        color: "from-yellow-500/20 to-yellow-700/10",
        iconColor: "text-yellow-400",
        items: [
            { name: "India Agriculture Crop Production CSV", desc: "State-district-crop-year production, area, and yield data across India." },
            { name: "Kerala Crop Dashboard CSV", desc: "300+ Kerala crop species with traits, stress tolerance, NDVI & climate data." },
            { name: "Kerala GeoJSON", desc: "District boundaries for interactive map visualization." },
        ],
    },
    {
        category: "Engineering",
        icon: Code,
        color: "from-purple-500/20 to-purple-700/10",
        iconColor: "text-purple-400",
        items: [
            { name: "Next.js 15 App Router", desc: "Server components by default, client islands only where needed." },
            { name: "Dynamic Imports", desc: "Charts, maps, and heavy components lazy-loaded to minimize initial JS bundle." },
            { name: "FastAPI (Python)", desc: "RandomForest prediction microservice with SHAP analysis on port 8000." },
            { name: "TypeScript + Tailwind", desc: "Type-safe codebase with utility-first styling and custom agro color palette." },
        ],
    },
    {
        category: "Performance",
        icon: Shield,
        color: "from-orange-500/20 to-orange-700/10",
        iconColor: "text-orange-400",
        items: [
            { name: "Server-Side CSV Parsing", desc: "PapaParse reads CSVs on the server with in-memory caching to avoid re-reads." },
            { name: "React.memo Optimization", desc: "Heavy chart and results components wrapped in memo to prevent re-renders." },
            { name: "No Bloat Policy", desc: "No large animation libraries, no redundant state, no unnecessary dependencies." },
        ],
    },
];

const modelDetails = [
    { label: "Model Type", value: "RandomForest (Ensemble)" },
    { label: "Classes", value: "400+ crop species" },
    { label: "Explainability", value: "Top-3 SHAP features" },
    { label: "Calibration", value: "CalibratedClassifierCV" },
    { label: "Output", value: "Top-10 crop rankings + probabilities" },
    { label: "Features", value: "Soil, Season, Rainfall, Temp, NDVI, Land Cover" },
];

export default function AboutPage() {
    return (
        <div className="min-h-screen bg-gradient-to-b from-background to-agro-green-900/10">
            <div className="section-container py-10">
                <div className="max-w-5xl mx-auto">

                    {/* Hero */}
                    <div className="mb-12 text-center">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-agro-green-500/10 text-agro-green-400 text-xs font-semibold uppercase tracking-wider mb-4">
                            Platform Overview
                        </div>
                        <h1 className="text-4xl font-extrabold mb-3">
                            About <span className="gradient-text">NicheAtlas</span>
                        </h1>
                        <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed text-sm">
                            A production-grade agricultural intelligence platform combining machine learning, satellite sensing, real-time weather, and comprehensive historical yield data to deliver actionable crop advisory at scale.
                        </p>
                    </div>

                    {/* Model Details */}
                    <div className="mb-10 p-6 rounded-2xl border border-agro-green-500/20 bg-agro-green-500/5">
                        <h2 className="font-bold text-lg mb-5 flex items-center gap-2">
                            <Brain className="h-5 w-5 text-agro-green-400" /> RandomForest Prediction Model
                        </h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                            {modelDetails.map(({ label, value }) => (
                                <div key={label} className="p-3 bg-background/50 rounded-xl border border-border">
                                    <div className="text-xs text-muted-foreground mb-1">{label}</div>
                                    <div className="text-sm font-semibold">{value}</div>
                                </div>
                            ))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-4 leading-relaxed">
                            The model was trained on a large-scale multi-class plant classification dataset with over 400 species. Features include soil type, land cover type, crop season, geographic elevation, solar radiation, rainfall, temperature, humidity, and satellite-derived NDVI values. SHAP analysis is performed on each prediction to return the top 3 most influential features driving each recommendation.
                        </p>
                    </div>

                    {/* Tech Stack Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-10">
                        {techStack.map(({ category, icon: Icon, color, iconColor, items }) => (
                            <div key={category} className="p-5 rounded-xl border border-border bg-card">
                                <div className={`inline-flex items-center gap-2 p-2 rounded-lg bg-gradient-to-br ${color} mb-4`}>
                                    <Icon className={`h-4 w-4 ${iconColor}`} />
                                    <span className="text-sm font-semibold">{category}</span>
                                </div>
                                <ul className="space-y-2.5">
                                    {items.map(({ name, desc }) => (
                                        <li key={name} className="flex flex-col gap-0.5">
                                            <span className="text-xs font-semibold">{name}</span>
                                            <span className="text-[11px] text-muted-foreground leading-relaxed">{desc}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>

                    {/* Data Transparency */}
                    <div className="p-6 rounded-2xl border border-border bg-card">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <BarChart2 className="h-5 w-5 text-agro-green-400" /> Data Sources & Transparency
                        </h2>
                        <div className="space-y-3 text-sm">
                            {[
                                {
                                    title: "India Agriculture Crop Production (Open Government Data)",
                                    desc: "State-wise, district-wise, crop-wise, year-wise production data in tonnes and hectares. Used for national trend analysis and top-crop rankings.",
                                },
                                {
                                    title: "Kerala Crop Dashboard (Compiled Agricultural Dataset)",
                                    desc: "Comprehensive dataset of 300+ Kerala crop species covering growth form, root type, leaf traits, reproductive traits, stress tolerance, soil pH, rainfall, NDVI, temperature, and land cover classification.",
                                },
                                {
                                    title: "Weatherstack API (Real-time Weather)",
                                    desc: "Live weather data including temperature, humidity, precipitation, UV index, and wind speed by location name or lat/lon coordinates.",
                                },
                                {
                                    title: "NDVI via Google Earth Engine / Open-Meteo",
                                    desc: "30-day NDVI averages from Sentinel-2 or MODIS satellite imagery via GEE. Falls back to P/ET biome estimation via Open-Meteo when GEE is unavailable.",
                                },
                                {
                                    title: "RandomForest Model Files",
                                    desc: "plant_recommendation_randomforest.joblib, plant_label_encoder.joblib, plant_to_common_mapping.joblib — pre-trained and serialized locally. Served via FastAPI microservice on port 8000.",
                                },
                            ].map(({ title, desc }) => (
                                <div key={title} className="flex gap-3 p-3 rounded-lg bg-muted/30">
                                    <Leaf className="h-4 w-4 text-agro-green-400 shrink-0 mt-0.5" />
                                    <div>
                                        <div className="font-semibold text-sm">{title}</div>
                                        <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{desc}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
