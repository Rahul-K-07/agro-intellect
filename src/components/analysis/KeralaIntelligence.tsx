"use client";

import { useState, useEffect, memo, useCallback } from "react";
import { Loader2, Search, Bot, ChevronDown, ChevronUp, Sparkles, Leaf, Droplets, Thermometer } from "lucide-react";
import {
    PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
} from "recharts";
import { cn } from "@/lib/utils";

interface GrowthForm { name: string; count: number }
interface StressCluster { tolerance: string; count: number; crops: string[] }
interface CropItem {
    scientificName: string; commonName: string;
    growthForm: string; stressTolerance: string;
    season: string; soilType: string; rainfall: string;
    ndvi: string; landCover: string;
    isVegetable: boolean; isFruit: boolean; isMedicinal: boolean; isCommercial: boolean;
}

const PIE_COLORS = ["#22c55e", "#86efac", "#4ade80", "#16a34a", "#15803d", "#134e4a", "#0d9488", "#0891b2", "#2563eb", "#7c3aed", "#db2777", "#ea580c"];

// ─── Crop Detail Card ──────────────────────────────────────────────────────

function CropCard({ crop }: { crop: CropItem }) {
    const [expanded, setExpanded] = useState(false);
    const [description, setDescription] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);

    const fetchDescription = useCallback(async () => {
        if (description !== null || loading) return; // already fetched or in-flight
        setLoading(true);
        setError(false);
        try {
            const res = await fetch("/api/crops/describe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    scientific_name: crop.scientificName,
                    common_name: crop.commonName,
                    growth_form: crop.growthForm,
                    stress_tolerance: crop.stressTolerance,
                    season: crop.season,
                    soil_type: crop.soilType,
                    rainfall: crop.rainfall,
                    ndvi: crop.ndvi,
                    land_cover: crop.landCover,
                    is_vegetable: crop.isVegetable,
                    is_fruit: crop.isFruit,
                    is_medicinal: crop.isMedicinal,
                    is_commercial: crop.isCommercial,
                }),
            });
            const data = await res.json();
            setDescription(data.description || "No description available.");
        } catch {
            setError(true);
            setDescription("Could not load description. Make sure the backend is running.");
        } finally {
            setLoading(false);
        }
    }, [crop, description, loading]);

    const handleToggle = () => {
        if (!expanded) fetchDescription();
        setExpanded((v) => !v);
    };

    const CATEGORY_BADGES = [
        { flag: crop.isVegetable, label: "Vegetable", cls: "bg-green-500/15 text-green-400 border-green-500/30" },
        { flag: crop.isFruit,     label: "Fruit",     cls: "bg-orange-500/15 text-orange-400 border-orange-500/30" },
        { flag: crop.isMedicinal, label: "Medicinal", cls: "bg-purple-500/15 text-purple-400 border-purple-500/30" },
        { flag: crop.isCommercial,label: "Commercial",cls: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30" },
    ].filter((b) => b.flag);

    return (
        <div
            className={cn(
                "rounded-xl border transition-all duration-200 overflow-hidden",
                expanded
                    ? "border-agro-green-500/40 bg-agro-green-500/5 shadow-md shadow-agro-green-900/20"
                    : "border-border bg-muted/30 hover:border-agro-green-500/30 hover:bg-muted/50",
            )}
        >
            {/* Card header — always visible, click to expand */}
            <button
                className="w-full text-left p-3 flex items-start gap-2"
                onClick={handleToggle}
                id={`crop-card-${crop.scientificName.replace(/\s+/g, "-")}`}
            >
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                        <span className="font-medium text-xs text-foreground truncate">
                            {crop.commonName || crop.scientificName}
                        </span>
                        {expanded
                            ? <ChevronUp className="h-3 w-3 text-agro-green-400 shrink-0" />
                            : <ChevronDown className="h-3 w-3 text-muted-foreground/50 shrink-0" />
                        }
                    </div>
                    <div className="text-[10px] text-muted-foreground italic truncate mt-0.5">
                        {crop.scientificName}
                    </div>

                    {/* Category + quick badges */}
                    <div className="flex gap-1 mt-1.5 flex-wrap">
                        {CATEGORY_BADGES.map((b) => (
                            <span key={b.label}
                                className={`text-[9px] px-1.5 py-0.5 rounded-full border font-medium ${b.cls}`}>
                                {b.label}
                            </span>
                        ))}
                        {crop.season && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                {crop.season.trim()}
                            </span>
                        )}
                    </div>
                </div>
            </button>

            {/* Expanded detail panel */}
            {expanded && (
                <div className="px-3 pb-3 space-y-3 border-t border-border/40 pt-3">

                    {/* AI Description */}
                    <div className="flex gap-2">
                        <div className="shrink-0 w-5 h-5 rounded-full bg-agro-green-500/20 border border-agro-green-500/30 flex items-center justify-center mt-0.5">
                            <Bot className="h-3 w-3 text-agro-green-400" />
                        </div>
                        <div className="flex-1">
                            <p className="text-[10px] text-agro-green-400 font-semibold mb-1 flex items-center gap-1">
                                <Sparkles className="h-2.5 w-2.5" /> AI Description
                                <span className="text-muted-foreground/40 font-normal">· TinyLlama · dataset-grounded</span>
                            </p>
                            {loading ? (
                                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                    <span>Generating description…</span>
                                </div>
                            ) : (
                                <p className={cn(
                                    "text-[11px] leading-relaxed",
                                    error ? "text-red-400/70" : "text-foreground/80"
                                )}>
                                    {description}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Dataset facts grid */}
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                        {crop.growthForm && (
                            <div className="flex items-start gap-1.5 p-1.5 rounded-lg bg-muted/40">
                                <Leaf className="h-3 w-3 text-agro-green-400 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-muted-foreground/60">Growth Form</p>
                                    <p className="text-foreground/80 leading-tight">{crop.growthForm.split(",")[0].trim()}</p>
                                </div>
                            </div>
                        )}
                        {crop.soilType && (
                            <div className="flex items-start gap-1.5 p-1.5 rounded-lg bg-muted/40">
                                <span className="text-[10px] shrink-0 mt-0.5">🪨</span>
                                <div>
                                    <p className="text-muted-foreground/60">Soil Type</p>
                                    <p className="text-foreground/80 leading-tight">{crop.soilType.split(",")[0].trim()}</p>
                                </div>
                            </div>
                        )}
                        {crop.rainfall && (
                            <div className="flex items-start gap-1.5 p-1.5 rounded-lg bg-muted/40">
                                <Droplets className="h-3 w-3 text-blue-400 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-muted-foreground/60">Rainfall</p>
                                    <p className="text-foreground/80 leading-tight">{crop.rainfall} mm</p>
                                </div>
                            </div>
                        )}
                        {crop.stressTolerance && (
                            <div className="flex items-start gap-1.5 p-1.5 rounded-lg bg-muted/40">
                                <Thermometer className="h-3 w-3 text-amber-400 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-muted-foreground/60">Stress Tolerance</p>
                                    <p className="text-foreground/80 leading-tight">{crop.stressTolerance.split(",")[0].trim()}</p>
                                </div>
                            </div>
                        )}
                        {crop.ndvi && (
                            <div className="flex items-start gap-1.5 p-1.5 rounded-lg bg-muted/40">
                                <span className="text-[10px] shrink-0 mt-0.5">📡</span>
                                <div>
                                    <p className="text-muted-foreground/60">NDVI</p>
                                    <p className="text-foreground/80 leading-tight">{crop.ndvi}</p>
                                </div>
                            </div>
                        )}
                        {crop.landCover && (
                            <div className="flex items-start gap-1.5 p-1.5 rounded-lg bg-muted/40">
                                <span className="text-[10px] shrink-0 mt-0.5">🗺️</span>
                                <div>
                                    <p className="text-muted-foreground/60">Land Cover</p>
                                    <p className="text-foreground/80 leading-tight">{crop.landCover.split(",")[0].trim()}</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── Main Component ────────────────────────────────────────────────────────

const KeralaIntelligence = memo(function KeralaIntelligence() {
    const [growthForms, setGrowthForms] = useState<GrowthForm[]>([]);
    const [stressClusters, setStressClusters] = useState<StressCluster[]>([]);
    const [crops, setCrops] = useState<CropItem[]>([]);
    const [summary, setSummary] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");

    useEffect(() => {
        Promise.all([
            fetch("/api/kerala-data?action=growth-forms").then(r => r.json()),
            fetch("/api/kerala-data?action=stress-clusters").then(r => r.json()),
            fetch("/api/kerala-data?action=summary").then(r => r.json()),
            fetch("/api/kerala-data?limit=50").then(r => r.json()),
        ]).then(([gf, sc, sum, cr]) => {
            setGrowthForms(gf.data || []);
            setStressClusters(sc.data || []);
            setSummary(sum);
            setCrops(cr.data || []);
            setLoading(false);
        });
    }, []);

    const filteredCrops = crops.filter(c => {
        const matchSearch = !search ||
            c.commonName?.toLowerCase().includes(search.toLowerCase()) ||
            c.scientificName?.toLowerCase().includes(search.toLowerCase());
        const matchCategory = !category ||
            (category === "vegetable" && c.isVegetable) ||
            (category === "fruit" && c.isFruit) ||
            (category === "medicinal" && c.isMedicinal) ||
            (category === "commercial" && c.isCommercial);
        return matchSearch && matchCategory;
    });

    if (loading) return (
        <div className="h-64 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-agro-green-400" />
        </div>
    );

    return (
        <div className="space-y-6">
            {/* Summary stats */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {[
                    { label: "Total Crops", value: summary.total, emoji: "🌿" },
                    { label: "Vegetables", value: summary.vegetables, emoji: "🥦" },
                    { label: "Fruits", value: summary.fruits, emoji: "🍎" },
                    { label: "Medicinal", value: summary.medicinal, emoji: "🌿" },
                    { label: "Commercial", value: summary.commercial, emoji: "💰" },
                    { label: "Ornamental", value: summary.ornamental, emoji: "🌸" },
                ].map(({ label, value, emoji }) => (
                    <div key={label} className="p-3 rounded-xl border border-border bg-card text-center">
                        <div className="text-xl mb-1">{emoji}</div>
                        <div className="font-bold text-agro-green-400 text-lg">{value ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">{label}</div>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Growth Form Pie */}
                <div className="p-5 rounded-xl border border-border bg-card">
                    <h3 className="font-semibold text-sm mb-4">📊 Growth Form Distribution</h3>
                    <ResponsiveContainer width="100%" height={260}>
                        <PieChart>
                            <Pie data={growthForms} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={90}
                                label={({ name, percent }) => `${name.slice(0, 12)} ${(percent * 100).toFixed(0)}%`}
                                labelLine={false} fontSize={9}>
                                {growthForms.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                            </Pie>
                            <Tooltip contentStyle={{ background: "hsl(155 30% 7%)", border: "1px solid hsl(155 20% 14%)", borderRadius: "8px", fontSize: "11px" }} />
                        </PieChart>
                    </ResponsiveContainer>
                </div>

                {/* Stress Tolerance Clusters */}
                <div className="p-5 rounded-xl border border-border bg-card overflow-auto">
                    <h3 className="font-semibold text-sm mb-4">🛡️ Stress Tolerance Clusters</h3>
                    <div className="space-y-2">
                        {stressClusters.slice(0, 8).map((c) => (
                            <div key={c.tolerance} className="flex items-start gap-3">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-xs font-medium truncate max-w-[140px]">{c.tolerance}</span>
                                        <span className="text-xs text-agro-green-400 font-semibold ml-2">{c.count}</span>
                                    </div>
                                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                        <div className="h-full bg-agro-green-500 rounded-full"
                                            style={{ width: `${Math.min(100, (c.count / (stressClusters[0]?.count || 1)) * 100)}%` }} />
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-1 truncate">{c.crops.join(", ")}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Crop Browser */}
            <div className="p-5 rounded-xl border border-border bg-card">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                    <div>
                        <h3 className="font-semibold text-sm">🔍 Crop Browser</h3>
                        <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                            Click any crop card to get a{" "}
                            <span className="text-agro-green-400 font-medium">TinyLlama AI description</span>{" "}
                            grounded in dataset facts
                        </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <div className="relative">
                            <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <input
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search crops..."
                                className="pl-8 pr-3 py-1.5 rounded-lg border border-border bg-background text-xs
                                           focus:ring-2 focus:ring-agro-green-500/30 outline-none"
                            />
                        </div>
                        <select
                            value={category}
                            onChange={e => setCategory(e.target.value)}
                            className="text-xs px-2 py-1.5 rounded-lg border border-border bg-card
                                       focus:ring-2 focus:ring-agro-green-500/30 outline-none"
                        >
                            <option value="">All Categories</option>
                            <option value="vegetable">Vegetables</option>
                            <option value="fruit">Fruits</option>
                            <option value="medicinal">Medicinal</option>
                            <option value="commercial">Commercial</option>
                        </select>
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[600px] overflow-y-auto pr-1">
                    {filteredCrops.length === 0 ? (
                        <p className="text-xs text-muted-foreground col-span-2 text-center py-6">No crops found</p>
                    ) : filteredCrops.map((c) => (
                        <CropCard key={c.scientificName} crop={c} />
                    ))}
                </div>
            </div>
        </div>
    );
});

export default KeralaIntelligence;
