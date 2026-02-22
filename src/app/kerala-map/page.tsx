import type { Metadata } from "next";
import KeralaMapClient from "./KeralaMapClient";

export const metadata: Metadata = {
    title: "Kerala District Map",
    description: "Interactive Kerala agricultural district map with production data and crop recommendations.",
};

export default function KeralaMapPage() {
    return (
        <div className="min-h-screen bg-gradient-to-b from-background to-agro-green-900/10">
            <div className="section-container py-10">
                <div className="max-w-6xl mx-auto">
                    <div className="mb-6">
                        <h1 className="text-3xl font-extrabold mb-2">
                            🗺️ <span className="gradient-text">Kerala District Map</span>
                        </h1>
                        <p className="text-muted-foreground text-sm">
                            Click on any district to view crop production data, best crops, and agricultural risk indicators.
                        </p>
                    </div>
                    <KeralaMapClient />
                </div>
            </div>
        </div>
    );
}
