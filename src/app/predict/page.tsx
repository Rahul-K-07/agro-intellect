import type { Metadata } from "next";
import PredictClient from "./PredictClient";

export const metadata: Metadata = {
    title: "Crop Prediction",
    description: "AI-powered crop recommendation using RandomForest, satellite NDVI, and real-time weather data.",
};

export default function PredictPage() {
    return (
        <div className="min-h-screen bg-gradient-to-b from-background to-agro-green-900/10">
            <div className="section-container py-10">
                <div className="max-w-5xl mx-auto">
                    <div className="mb-8">
                        <h1 className="text-3xl font-extrabold mb-2">
                            🌾 <span className="gradient-text">AI Crop Prediction</span>
                        </h1>
                        <p className="text-muted-foreground text-sm leading-relaxed">
                            Enter your field parameters to get AI-powered crop recommendations. Weather and NDVI data are automatically fetched from your location.
                        </p>
                    </div>
                    <PredictClient />
                </div>
            </div>
        </div>
    );
}
