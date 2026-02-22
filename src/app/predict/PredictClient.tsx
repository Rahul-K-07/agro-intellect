"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import PredictForm from "@/components/predict/PredictForm";
import { Loader2 } from "lucide-react";

const PredictionResults = dynamic(
    () => import("@/components/predict/PredictionResults"),
    { loading: () => <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-agro-green-400" /></div> }
);

interface Results {
    predictions: unknown[];
    source?: string;
    message?: string;
}

export default function PredictClient() {
    const [results, setResults] = useState<Results | null>(null);
    const [weather, setWeather] = useState<{ temperature: number; humidity: number; rainfall: number } | null>(null);
    const [ndvi, setNdvi] = useState<{ ndvi: number } | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleResults = (res: unknown, w: unknown, n: unknown) => {
        if (Array.isArray(res)) {
            setResults({ predictions: res });
        } else {
            setResults(res as Results);
        }
        setWeather(w as typeof weather);
        setNdvi(n as typeof ndvi);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Form panel */}
            <div className="lg:col-span-2">
                <PredictForm
                    onResults={handleResults}
                    isLoading={isLoading}
                    setIsLoading={setIsLoading}
                />
            </div>

            {/* Results panel */}
            <div className="lg:col-span-3">
                {!results && !isLoading && (
                    <div className="flex flex-col items-center justify-center h-full min-h-64 rounded-xl border-2 border-dashed border-border text-center p-8">
                        <div className="text-4xl mb-3">🌱</div>
                        <p className="font-medium text-sm mb-1">No Predictions Yet</p>
                        <p className="text-xs text-muted-foreground">
                            Fill in your field parameters and click &quot;Predict Best Crops&quot; to get AI recommendations.
                        </p>
                    </div>
                )}
                {isLoading && (
                    <div className="flex flex-col items-center justify-center h-full min-h-64 rounded-xl border border-border bg-card">
                        <Loader2 className="h-8 w-8 animate-spin text-agro-green-400 mb-3" />
                        <p className="text-sm font-medium">Running AI Prediction...</p>
                        <p className="text-xs text-muted-foreground mt-1">Fetching data and computing crop recommendations</p>
                    </div>
                )}
                {results && weather && ndvi && !isLoading && (
                    <PredictionResults
                        predictions={results.predictions as Parameters<typeof PredictionResults>[0]["predictions"]}
                        weather={weather}
                        ndvi={ndvi}
                        source={results.source}
                        message={results.message}
                    />
                )}
            </div>
        </div>
    );
}
