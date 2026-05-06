"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Loader2, X, MapPin, Leaf, Activity } from "lucide-react";
import { calculateRisk } from "@/lib/risk-calculator";
import { cn } from "@/lib/utils";

const KeralaMap = dynamic(() => import("@/components/map/KeralaMap"), {
    ssr: false,
    loading: () => (
        <div className="h-[500px] flex items-center justify-center rounded-xl border border-border bg-card">
            <Loader2 className="h-6 w-6 animate-spin text-agro-green-400" />
        </div>
    ),
});

interface DistrictInfo {
    name: string;
    crops: string[];
    risk: string;
    lat: number;
    lon: number;
}

// Mock district production data
const DISTRICT_PRODUCTION: Record<string, number> = {
    "Thiruvananthapuram": 250000,
    "Kollam": 210000,
    "Pathanamthitta": 85000,
    "Alappuzha": 180000,
    "Kottayam": 120000,
    "Idukki": 95000,
    "Ernakulam": 300000,
    "Thrissur": 280000,
    "Palakkad": 450000,
    "Malappuram": 200000,
    "Kozhikode": 175000,
    "Wayanad": 140000,
    "Kannur": 165000,
    "Kasaragod": 130000,
};

// Short agronomic descriptions for each crop found in Kerala districts
const CROP_DESCRIPTIONS: Record<string, string> = {
    "Coconut":      "Kerala's signature cash crop — used for oil, coir, and toddy. Thrives in coastal sandy loam.",
    "Cashew":       "Grows on laterite slopes. Harvested Feb–May; nuts and apple both have market value.",
    "Rice":         "Paddy dominates wetlands and kuttanad. Kharif and Rabi seasons; needs well-irrigated fields.",
    "Areca Nut":    "Betel-nut palm; intercropped with coconut. High-value cash crop for northern Kerala.",
    "Pepper":       "'Black gold' of Malabar — a climbing vine needing shade trees. Vulnerable to Phytophthora.",
    "Coffee":       "Shade-grown Robusta/Arabica in Wayanad's misty hills. Harvested Nov–Jan.",
    "Tea":          "Grown at 1000–2000 m altitude; Munnar and Wayanad estates. Produces CTC and orthodox grades.",
    "Cardamom":     "'Queen of Spices'; shade-grown under jungle trees in Idukki. Best quality from 600–1500 m.",
    "Ginger":       "Short-duration spice crop (8–9 months). Prefers well-drained loamy soil with partial shade.",
    "Banana":       "Nendran variety is Kerala's prized cooking banana. Grows year-round in fertile alluvial soil.",
    "Plantain":     "Closely related to banana; used raw and ripe. High demand in local and export markets.",
    "Sugarcane":    "Grown in Palakkad plains with canal irrigation. 10–12 month crop; used for jaggery and sugar mills.",
    "Tapioca":      "Drought-hardy root crop; staple food and industrial starch source. Grows in poor laterite soils.",
    "Rubber":       "Hevea brasiliensis plantations in midland Kerala. Latex tapped early morning; 5–30 yr productive life.",
    "Coir":         "Fibre from coconut husk; Alappuzha is the coir capital. Used in mats, ropes, and eco-products.",
    "Fishing":      "Alappuzha's backwaters support freshwater & brackish fisheries — Kerala's blue economy.",
    "Black Pepper": "Same as pepper — Thiruvananthapuram's hill areas grow quality black pepper vines on shade trees.",
};


export default function KeralaMapClient() {
    const [selectedDistrict, setSelectedDistrict] = useState<DistrictInfo | null>(null);

    const risk = selectedDistrict
        ? calculateRisk({ rainfall: 1200, temperature: 26, humidity: 75, ndvi: 0.62 })
        : null;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Map */}
            <div className="lg:col-span-2">
                <div className="rounded-xl border border-agro-green-500/20 bg-card overflow-hidden">
                    <div className="px-4 py-3 border-b border-border flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-agro-green-400" />
                        <span className="font-semibold text-sm">Kerala Agricultural Districts</span>
                        <span className="ml-auto text-xs text-muted-foreground">Click a district to explore</span>
                    </div>
                    <KeralaMap onDistrictSelect={setSelectedDistrict} />
                </div>
            </div>

            {/* District Panel */}
            <div className="space-y-4">
                {!selectedDistrict ? (
                    <div className="h-64 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border text-center p-6">
                        <MapPin className="h-8 w-8 text-muted-foreground mb-3" />
                        <p className="font-medium text-sm mb-1">Select a District</p>
                        <p className="text-xs text-muted-foreground">Click on any Kerala district on the map to view agricultural analytics.</p>
                    </div>
                ) : (
                    <>
                        {/* District Header */}
                        <div className="p-4 rounded-xl border border-agro-green-500/30 bg-agro-green-500/5">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <h3 className="font-bold text-base">{selectedDistrict.name}</h3>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        {selectedDistrict.lat.toFixed(4)}°N, {selectedDistrict.lon.toFixed(4)}°E
                                    </p>
                                </div>
                                <button onClick={() => setSelectedDistrict(null)} className="p-1 rounded hover:bg-muted transition-colors">
                                    <X className="h-4 w-4 text-muted-foreground" />
                                </button>
                            </div>
                        </div>

                        {/* Best Crops */}
                        <div className="p-4 rounded-xl border border-border bg-card">
                            <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
                                <Leaf className="h-3.5 w-3.5 text-agro-green-400" /> Best Crops
                            </h4>
                            <div className="space-y-3">
                                {selectedDistrict.crops.map((crop, i) => (
                                    <div key={crop} className="flex gap-2.5">
                                        <span className="text-xs font-bold text-agro-green-400 w-4 shrink-0 pt-0.5">{i + 1}.</span>
                                        <div>
                                            <p className="text-sm font-medium text-foreground">{crop}</p>
                                            {CROP_DESCRIPTIONS[crop] && (
                                                <p className="text-[11px] text-muted-foreground/70 leading-relaxed mt-0.5">
                                                    {CROP_DESCRIPTIONS[crop]}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Production */}
                        <div className="p-4 rounded-xl border border-border bg-card">
                            <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-3">Production</h4>
                            <div className="text-2xl font-bold text-agro-green-400">
                                {((DISTRICT_PRODUCTION[selectedDistrict.name] || 0) / 1000).toFixed(1)}K
                                <span className="text-sm text-muted-foreground font-normal ml-1">tonnes</span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">Annual agricultural output</p>
                        </div>

                        {/* Risk */}
                        {risk && (
                            <div className={cn("p-4 rounded-xl border", {
                                "border-agro-green-500/30 bg-agro-green-500/5": risk.level === "Low",
                                "border-yellow-500/30 bg-yellow-500/5": risk.level === "Moderate",
                                "border-red-500/30 bg-red-500/5": risk.level === "High",
                            })}>
                                <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                    <Activity className="h-3.5 w-3.5" /> Agricultural Risk
                                </h4>
                                <div className={cn("text-xl font-bold", {
                                    "text-agro-green-400": risk.level === "Low",
                                    "text-yellow-400": risk.level === "Moderate",
                                    "text-red-400": risk.level === "High",
                                })}>
                                    {selectedDistrict.risk}
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">{risk.recommendation}</p>
                            </div>
                        )}
                    </>
                )}

                {/* All Districts list */}
                <div className="p-4 rounded-xl border border-border bg-card">
                    <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-3">All 14 Districts</h4>
                    <div className="space-y-1 max-h-40 overflow-y-auto">
                        {Object.entries(DISTRICT_PRODUCTION)
                            .sort((a, b) => b[1] - a[1])
                            .map(([name, prod]) => (
                                <div key={name} className="flex justify-between text-xs py-0.5">
                                    <span className={cn(selectedDistrict?.name === name ? "text-agro-green-400 font-semibold" : "text-foreground")}>
                                        {name}
                                    </span>
                                    <span className="text-muted-foreground">{(prod / 1000).toFixed(0)}K T</span>
                                </div>
                            ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
