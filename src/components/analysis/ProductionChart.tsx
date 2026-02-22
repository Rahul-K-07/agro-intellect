"use client";

import { useState, useEffect, memo } from "react";
import { Loader2, Filter, TrendingUp } from "lucide-react";
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, BarChart, Bar, Legend,
} from "recharts";

interface TrendPoint {
    year: string;
    production: number;
    area: number;
    yieldPerHa: number;
}

interface TopCrop {
    name: string;
    production: number;
    area: number;
    yieldPerHa: number;
}

const ProductionChart = memo(function ProductionChart() {
    const [trends, setTrends] = useState<TrendPoint[]>([]);
    const [topCrops, setTopCrops] = useState<TopCrop[]>([]);
    const [states, setStates] = useState<string[]>([]);
    const [selectedState, setSelectedState] = useState("");
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState<"trends" | "top-crops">("trends");

    useEffect(() => {
        fetch("/api/india-production?action=states")
            .then((r) => r.json())
            .then((d) => setStates(d.data || []));
    }, []);

    useEffect(() => {
        setLoading(true);
        const stateParam = selectedState ? `&state=${encodeURIComponent(selectedState)}` : "";
        Promise.all([
            fetch(`/api/india-production?action=trends${stateParam}`).then((r) => r.json()),
            fetch(`/api/india-production?action=top-crops${stateParam}`).then((r) => r.json()),
        ]).then(([t, c]) => {
            setTrends(t.data || []);
            setTopCrops(c.data || []);
            setLoading(false);
        });
    }, [selectedState]);

    return (
        <div className="space-y-5">
            {/* Controls */}
            <div className="flex flex-wrap items-center gap-3">
                <div className="flex gap-1 p-1 rounded-lg bg-muted">
                    {(["trends", "top-crops"] as const).map((v) => (
                        <button
                            key={v}
                            onClick={() => setView(v)}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all capitalize ${view === v ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                        >
                            {v === "trends" ? "📈 Production Trends" : "🏆 Top Crops"}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-2">
                    <Filter className="h-3.5 w-3.5 text-muted-foreground" />
                    <select
                        value={selectedState}
                        onChange={(e) => setSelectedState(e.target.value)}
                        className="text-xs px-3 py-1.5 rounded-lg border border-border bg-card focus:ring-2 focus:ring-agro-green-500/30 outline-none"
                    >
                        <option value="">All States</option>
                        {states.map((s) => <option key={s}>{s}</option>)}
                    </select>
                </div>
                {selectedState && (
                    <span className="text-xs px-2 py-1 rounded-full bg-agro-green-500/10 text-agro-green-400">
                        {selectedState}
                    </span>
                )}
            </div>

            {loading ? (
                <div className="h-72 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-agro-green-400" />
                </div>
            ) : view === "trends" ? (
                <div className="p-5 rounded-xl border border-border bg-card">
                    <h3 className="font-semibold text-sm flex items-center gap-2 mb-4">
                        <TrendingUp className="h-4 w-4 text-agro-green-400" />
                        Year-wise Production Trend {selectedState && `· ${selectedState}`}
                    </h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={trends} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(142 20% 14%)" />
                            <XAxis dataKey="year" tick={{ fontSize: 10 }} stroke="hsl(142 15% 45%)" />
                            <YAxis tick={{ fontSize: 10 }} stroke="hsl(142 15% 45%)" />
                            <Tooltip
                                contentStyle={{ background: "hsl(155 30% 7%)", border: "1px solid hsl(155 20% 14%)", borderRadius: "8px", fontSize: "11px" }}
                                labelStyle={{ color: "hsl(142 20% 95%)" }}
                            />
                            <Legend wrapperStyle={{ fontSize: "11px" }} />
                            <Line type="monotone" dataKey="production" stroke="#22c55e" strokeWidth={2} dot={false} name="Production (T)" />
                            <Line type="monotone" dataKey="yieldPerHa" stroke="#60a5fa" strokeWidth={2} dot={false} name="Yield/Ha" yAxisId={0} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            ) : (
                <div className="p-5 rounded-xl border border-border bg-card">
                    <h3 className="font-semibold text-sm mb-4">🏆 Top 15 Crops by Production {selectedState && `· ${selectedState}`}</h3>
                    <ResponsiveContainer width="100%" height={380}>
                        <BarChart data={topCrops} layout="vertical" margin={{ top: 5, right: 20, left: 70, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(142 20% 14%)" />
                            <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(142 15% 45%)" />
                            <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} stroke="hsl(142 15% 45%)" width={65} />
                            <Tooltip contentStyle={{ background: "hsl(155 30% 7%)", border: "1px solid hsl(155 20% 14%)", borderRadius: "8px", fontSize: "11px" }} />
                            <Bar dataKey="production" fill="#22c55e" radius={[0, 4, 4, 0]} name="Production (T)" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            )}

            {/* Stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { label: "Total Records", value: `${(trends.reduce((s, t) => s + t.production, 0) / 1e6).toFixed(1)}M T` },
                    { label: "Years Covered", value: trends.length },
                    { label: "Top Crop", value: topCrops[0]?.name || "—" },
                    { label: "Best Yield/Ha", value: topCrops.length ? `${Math.max(...topCrops.map((c) => c.yieldPerHa)).toFixed(1)}` : "—" },
                ].map(({ label, value }) => (
                    <div key={label} className="p-3 rounded-lg border border-border bg-card text-center">
                        <div className="text-xs text-muted-foreground mb-1">{label}</div>
                        <div className="font-bold text-sm text-agro-green-400 truncate">{value}</div>
                    </div>
                ))}
            </div>
        </div>
    );
});

export default ProductionChart;
