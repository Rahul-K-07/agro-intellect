import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || "http://localhost:8000";

export interface PredictRequest {
    soilType: string;
    landCover: string;
    season: string;
    temperature: number;
    humidity: number;
    rainfall: number;
    ndvi: number;
    lat?: number;
    lon?: number;
    elevation?: number;
    solarRadiation?: number;
    ph?: number;
}

export interface CropPrediction {
    scientificName: string;
    commonName: string;
    probability: number;
    rank: number;
    confidence: "High" | "Moderate" | "Low";
    shapFactors: Array<{ feature: string; value: string; impact: "positive" | "negative" }>;
}

function getConfidenceBadge(probability: number): "High" | "Moderate" | "Low" {
    if (probability >= 0.5) return "High";
    if (probability >= 0.2) return "Moderate";
    return "Low";
}

export async function POST(req: NextRequest) {
    const body: PredictRequest = await req.json();

    const {
        soilType,
        landCover,
        season,
        temperature,
        humidity,
        rainfall,
        ndvi,
        elevation = 300,
        solarRadiation = 5.5,   // fallback only — form sends real value
        ph = 6.5,               // fallback only — form sends real value
    } = body;

    if (!soilType || !season || temperature == null) {
        return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    try {
        // Proxy to Python FastAPI service (TabNet – ~1.4 MB, fast & lightweight)
        const res = await fetch(`${PYTHON_SERVICE_URL}/predict`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                soil_type: soilType,
                land_cover: landCover || "Agriculture",
                season,
                temperature,
                humidity,
                rainfall,
                ndvi,
                elevation,
                solar_radiation: solarRadiation,
                ph,
            }),
            // 15 s – TabNet model is tiny (~1.4 MB), predictions are near-instant.
            signal: AbortSignal.timeout(15000),
        });

        if (!res.ok) throw new Error("Python service error");

        const data = await res.json();
        return NextResponse.json(data);
    } catch {
        // Fallback: return mock predictions based on inputs
        const mockPredictions = generateMockPredictions(
            soilType,
            season,
            temperature,
            rainfall,
            ndvi
        );
        return NextResponse.json({
            predictions: mockPredictions,
            source: "fallback",
            message:
                "TabNet prediction service unavailable. Showing rule-based estimates. Start predict_server.py for AI predictions.",
        });
    }
}

function generateMockPredictions(
    soilType: string,
    season: string,
    temperature: number,
    rainfall: number,
    ndvi: number
): CropPrediction[] {
    const crops = [
        {
            scientificName: "Oryza sativa",
            commonName: "Rice",
            baseProb: season === "Kharif" ? 0.82 : 0.45,
        },
        {
            scientificName: "Cocos nucifera",
            commonName: "Coconut",
            baseProb: rainfall > 1000 ? 0.75 : 0.4,
        },
        {
            scientificName: "Musa acuminata",
            commonName: "Banana",
            baseProb: temperature > 24 ? 0.68 : 0.35,
        },
        {
            scientificName: "Mangifera indica",
            commonName: "Mango",
            baseProb: season === "Zaid" ? 0.65 : 0.42,
        },
        {
            scientificName: "Camellia sinensis",
            commonName: "Tea",
            baseProb: ndvi > 0.6 ? 0.60 : 0.3,
        },
        {
            scientificName: "Coffea arabica",
            commonName: "Coffee",
            baseProb: soilType === "Loamy" ? 0.55 : 0.28,
        },
        {
            scientificName: "Elettaria cardamomum",
            commonName: "Cardamom",
            baseProb: rainfall > 1500 ? 0.52 : 0.25,
        },
        {
            scientificName: "Hevea brasiliensis",
            commonName: "Rubber",
            baseProb: temperature > 25 && rainfall > 1200 ? 0.48 : 0.22,
        },
        {
            scientificName: "Zingiber officinale",
            commonName: "Ginger",
            baseProb: soilType === "Sandy loam" ? 0.45 : 0.2,
        },
        {
            scientificName: "Piper nigrum",
            commonName: "Black Pepper",
            baseProb: ndvi > 0.5 ? 0.42 : 0.18,
        },
    ];

    // Normalize probabilities
    const total = crops.reduce((s, c) => s + c.baseProb, 0);
    return crops
        .map((c, i) => ({
            scientificName: c.scientificName,
            commonName: c.commonName,
            probability: parseFloat((c.baseProb / total).toFixed(3)),
            rank: i + 1,
            confidence: getConfidenceBadge(c.baseProb / total),
            shapFactors: [
                { feature: "Season", value: season, impact: "positive" as const },
                {
                    feature: "Rainfall",
                    value: `${rainfall}mm`,
                    impact: rainfall > 1000 ? ("positive" as const) : ("negative" as const),
                },
                {
                    feature: "NDVI",
                    value: ndvi.toFixed(2),
                    impact: ndvi > 0.4 ? ("positive" as const) : ("negative" as const),
                },
            ],
        }))
        .sort((a, b) => b.probability - a.probability)
        .map((c, i) => ({ ...c, rank: i + 1 }));
}
