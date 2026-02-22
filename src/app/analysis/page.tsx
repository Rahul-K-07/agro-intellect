import type { Metadata } from "next";
import AnalysisClient from "./AnalysisClient";

export const metadata: Metadata = {
    title: "Crop Analysis",
    description: "India crop production trends, Kerala intelligence, and agricultural risk indicators.",
};

export default function AnalysisPage() {
    return (
        <div className="min-h-screen bg-gradient-to-b from-background to-agro-green-900/10">
            <div className="section-container py-10">
                <div className="max-w-6xl mx-auto">
                    <div className="mb-8">
                        <h1 className="text-3xl font-extrabold mb-2">
                            📊 <span className="gradient-text">Crop Analytics</span>
                        </h1>
                        <p className="text-muted-foreground text-sm">
                            Historical production trends, Kerala crop intelligence, and agricultural risk analysis.
                        </p>
                    </div>
                    <AnalysisClient />
                </div>
            </div>
        </div>
    );
}
