"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import dynamic from "next/dynamic";
import { BarChart2, Leaf, Activity, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const ProductionChart = dynamic(() => import("@/components/analysis/ProductionChart"), {
    loading: () => <ChartSkeleton />,
    ssr: false,
});

const KeralaIntelligence = dynamic(() => import("@/components/analysis/KeralaIntelligence"), {
    loading: () => <ChartSkeleton />,
    ssr: false,
});

const RiskIndicator = dynamic(() => import("@/components/analysis/RiskIndicator"), {
    loading: () => <ChartSkeleton />,
    ssr: false,
});

function ChartSkeleton() {
    return (
        <div className="rounded-xl border border-border bg-card p-6 h-64 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-agro-green-400" />
        </div>
    );
}

const TABS = [
    { id: "india", label: "India Production", icon: BarChart2 },
    { id: "kerala", label: "Kerala Intelligence", icon: Leaf },
    { id: "risk", label: "Crop Impact Simulator", icon: Activity },
];

export default function AnalysisClient() {
    const [activeTab, setActiveTab] = useState("india");
    const [mounted, setMounted] = useState(false);

    useEffect(() => { setMounted(true); }, []);

    const renderTab = useCallback(() => {
        if (!mounted) return <ChartSkeleton />;
        switch (activeTab) {
            case "india": return <ProductionChart />;
            case "kerala": return <KeralaIntelligence />;
            case "risk": return <RiskIndicator />;
            default: return null;
        }
    }, [activeTab, mounted]);

    return (
        <div className="space-y-6">
            {/* Tab Navigation */}
            <div className="flex gap-1 p-1 rounded-xl bg-card border border-border w-fit">
                {TABS.map(({ id, label, icon: Icon }) => (
                    <button
                        key={id}
                        onClick={() => setActiveTab(id)}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                            activeTab === id
                                ? "bg-agro-green-500 text-white shadow-sm"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted"
                        )}
                    >
                        <Icon className="h-4 w-4" />
                        {label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <Suspense fallback={<ChartSkeleton />}>
                {renderTab()}
            </Suspense>
        </div>
    );
}
