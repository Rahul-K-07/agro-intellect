"use client";

import { memo } from "react";
import { cn } from "@/lib/utils";
import { TrendingUp, AlertCircle, CheckCircle, Leaf } from "lucide-react";
import { calculateRisk } from "@/lib/risk-calculator";

interface CropPrediction {
    scientificName: string;
    commonName: string;
    probability: number;
    rank: number;
    confidence: "High" | "Moderate" | "Low";
    shapFactors: Array<{ feature: string; value: string; impact: "positive" | "negative" }>;
}

interface PredictionResultsProps {
    predictions: CropPrediction[];
    weather: { temperature: number; humidity: number; rainfall: number };
    ndvi: { ndvi: number };
    source?: string;
    message?: string;
}

const CONFIDENCE_STYLES: Record<string, string> = {
    High: "bg-agro-green-500/15 text-agro-green-400 border-agro-green-500/30",
    Moderate: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
    Low: "bg-red-500/15 text-red-400 border-red-500/30",
};

const MEDAL = ["🥇", "🥈", "🥉"];

const PredictionResults = memo(function PredictionResults({
    predictions,
    weather,
    ndvi,
    source,
    message,
}: PredictionResultsProps) {
    const risk = calculateRisk({
        rainfall: weather.rainfall,
        temperature: weather.temperature,
        ndvi: ndvi.ndvi,
        humidity: weather.humidity,
    });

    const riskColor = {
        Low: "bg-agro-green-500/10 border-agro-green-500/30 text-agro-green-400",
        Moderate: "bg-yellow-500/10 border-yellow-500/30 text-yellow-400",
        High: "bg-red-500/10 border-red-500/30 text-red-400",
    }[risk.level];

    return (
        <div className="space-y-5">
            {message && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{message}</span>
                </div>
            )}

            {/* Risk Indicator */}
            <div className={cn("p-4 rounded-xl border", riskColor)}>
                <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold uppercase tracking-wide">Agricultural Risk</span>
                    <span className="font-bold text-lg">{risk.level}</span>
                </div>
                <p className="text-xs opacity-80">{risk.recommendation}</p>
                <div className="mt-2 flex gap-3 text-xs opacity-70">
                    <span>Rainfall risk: {risk.components.rainfallRisk}/40</span>
                    <span>Temp risk: {risk.components.temperatureRisk}/35</span>
                    <span>NDVI risk: {risk.components.ndviRisk}/25</span>
                </div>
            </div>

            {/* Input Summary */}
            <div className="grid grid-cols-4 gap-2">
                {[
                    { label: "Temp", value: `${weather.temperature}°C` },
                    { label: "Humidity", value: `${weather.humidity}%` },
                    { label: "Rainfall", value: `${weather.rainfall}mm` },
                    { label: "NDVI", value: ndvi.ndvi.toFixed(3) },
                ].map(({ label, value }) => (
                    <div key={label} className="p-2 rounded-lg border border-border bg-card text-center">
                        <div className="text-xs text-muted-foreground">{label}</div>
                        <div className="font-semibold text-sm text-agro-green-400 mt-0.5">{value}</div>
                    </div>
                ))}
            </div>

            {/* Predictions */}
            <div className="space-y-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-agro-green-400" />
                    Top {predictions.length} Recommended Crops
                </h3>

                {predictions.map((crop, idx) => (
                    <div
                        key={crop.scientificName}
                        className={cn(
                            "p-4 rounded-xl border bg-card transition-all",
                            idx === 0 && "border-agro-green-500/40 bg-agro-green-500/5",
                            idx !== 0 && "border-border"
                        )}
                    >
                        <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="text-base">{idx < 3 ? MEDAL[idx] : `#${crop.rank}`}</span>
                                    <div>
                                        <div className="font-semibold text-sm leading-tight">{crop.commonName}</div>
                                        <div className="text-xs text-muted-foreground italic">{crop.scientificName}</div>
                                    </div>
                                </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                                <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full border", CONFIDENCE_STYLES[crop.confidence])}>
                                    {crop.confidence}
                                </span>
                                <span className="text-sm font-bold text-agro-green-400">
                                    {(crop.probability * 100).toFixed(1)}%
                                </span>
                            </div>
                        </div>

                        {/* Probability bar */}
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden mb-2">
                            <div
                                className="h-full bg-agro-green-500 rounded-full transition-all"
                                style={{ width: `${Math.min(100, crop.probability * 100 * 2)}%` }}
                            />
                        </div>

                        {/* SHAP factors */}
                        {crop.shapFactors && crop.shapFactors.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-1">
                                {crop.shapFactors.slice(0, 3).map((f) => (
                                    <span
                                        key={f.feature}
                                        className={cn(
                                            "flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border",
                                            f.impact === "positive"
                                                ? "border-agro-green-500/20 text-agro-green-400 bg-agro-green-500/5"
                                                : "border-orange-500/20 text-orange-400 bg-orange-500/5"
                                        )}
                                    >
                                        {f.impact === "positive" ? (
                                            <CheckCircle className="h-2.5 w-2.5" />
                                        ) : (
                                            <AlertCircle className="h-2.5 w-2.5" />
                                        )}
                                        {f.feature}: {f.value}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {source === "fallback" && (
                <p className="text-xs text-muted-foreground text-center">
                    ⚠️ Showing rule-based estimates. Start <code className="text-agro-green-400">predict_server.py</code> for full AI predictions.
                </p>
            )}
        </div>
    );
});

export default PredictionResults;
