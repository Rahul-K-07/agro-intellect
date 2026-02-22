"use client";

import { useState, useCallback, memo } from "react";

// Kerala districts with approximate SVG path positions (relative grid layout)
// Coordinates mapped to a 300x700 SVG viewport representing Kerala's shape
// Districts arranged roughly N→S and W→E as in reality

export const KERALA_DISTRICTS: Record<string, {
    lat: number; lon: number; crops: string[]; risk: string;
    // SVG polygon points (x,y) for simplified district shape
    svgPoints: string;
    labelX: number;
    labelY: number;
}> = {
    "Kasaragod": {
        lat: 12.4996, lon: 74.9869, risk: "Low",
        crops: ["Coconut", "Cashew", "Rice", "Areca Nut"],
        svgPoints: "40,10 140,10 145,15 130,60 90,65 35,55",
        labelX: 90, labelY: 38
    },
    "Kannur": {
        lat: 11.8745, lon: 75.3704, risk: "Low",
        crops: ["Coconut", "Rice", "Pepper", "Areca Nut"],
        svgPoints: "35,55 130,60 135,68 120,115 75,120 28,105",
        labelX: 83, labelY: 88
    },
    "Wayanad": {
        lat: 11.6854, lon: 76.1320, risk: "Moderate",
        crops: ["Coffee", "Tea", "Pepper", "Cardamom"],
        svgPoints: "120,115 190,80 215,90 200,135 155,145",
        labelX: 165, labelY: 116
    },
    "Kozhikode": {
        lat: 11.2588, lon: 75.7804, risk: "Low",
        crops: ["Coconut", "Rice", "Pepper", "Ginger"],
        svgPoints: "28,105 120,115 155,145 140,175 45,170 22,145",
        labelX: 85, labelY: 143
    },
    "Malappuram": {
        lat: 11.0510, lon: 76.0711, risk: "Low",
        crops: ["Rice", "Coconut", "Banana", "Plantain"],
        svgPoints: "45,170 140,175 155,145 200,135 195,185 130,220 50,210",
        labelX: 118, labelY: 190
    },
    "Palakkad": {
        lat: 10.7867, lon: 76.6548, risk: "Moderate",
        crops: ["Rice", "Coconut", "Sugarcane", "Banana"],
        svgPoints: "130,220 195,185 230,200 225,255 160,270 95,255",
        labelX: 178, labelY: 230
    },
    "Thrissur": {
        lat: 10.5276, lon: 76.2144, risk: "Moderate",
        crops: ["Rice", "Coconut", "Banana", "Tapioca"],
        svgPoints: "50,210 130,220 95,255 80,290 35,275 30,240",
        labelX: 75, labelY: 255
    },
    "Ernakulam": {
        lat: 9.9816, lon: 76.2999, risk: "Low",
        crops: ["Coconut", "Rice", "Rubber", "Tapioca"],
        svgPoints: "35,275 80,290 95,255 160,270 150,330 55,340",
        labelX: 100, labelY: 308
    },
    "Idukki": {
        lat: 9.9189, lon: 77.1025, risk: "Low",
        crops: ["Cardamom", "Tea", "Coffee", "Rubber"],
        svgPoints: "160,270 225,255 240,310 215,365 165,370 150,330",
        labelX: 195, labelY: 318
    },
    "Kottayam": {
        lat: 9.5916, lon: 76.5222, risk: "Low",
        crops: ["Rubber", "Rice", "Coconut", "Tapioca"],
        svgPoints: "55,340 150,330 165,370 145,410 65,405",
        labelX: 110, labelY: 372
    },
    "Alappuzha": {
        lat: 9.4981, lon: 76.3388, risk: "High",
        crops: ["Rice", "Coconut", "Coir", "Fishing"],
        svgPoints: "30,350 55,340 65,405 50,440 20,420",
        labelX: 42, labelY: 393
    },
    "Pathanamthitta": {
        lat: 9.2648, lon: 76.7870, risk: "Moderate",
        crops: ["Rubber", "Rice", "Coconut", "Pepper"],
        svgPoints: "65,405 145,410 165,370 215,365 200,430 140,455 70,445",
        labelX: 148, labelY: 422
    },
    "Kollam": {
        lat: 8.8932, lon: 76.6141, risk: "Low",
        crops: ["Coconut", "Cashew", "Rubber", "Rice"],
        svgPoints: "20,420 50,440 70,445 140,455 120,510 30,505",
        labelX: 80, labelY: 474
    },
    "Thiruvananthapuram": {
        lat: 8.5241, lon: 76.9366, risk: "Low",
        crops: ["Coconut", "Tapioca", "Banana", "Black Pepper"],
        svgPoints: "30,505 120,510 140,455 200,430 185,560 60,570",
        labelX: 118, labelY: 527
    },
};

const RISK_COLORS: Record<string, { fill: string; hover: string; active: string }> = {
    Low: { fill: "#166534", hover: "#15803d", active: "#22c55e" },
    Moderate: { fill: "#92400e", hover: "#b45309", active: "#f59e0b" },
    High: { fill: "#7f1d1d", hover: "#991b1b", active: "#ef4444" },
};

interface DistrictInfo {
    name: string;
    crops: string[];
    risk: string;
    lat: number;
    lon: number;
}

interface KeralaMapProps {
    onDistrictSelect?: (district: DistrictInfo) => void;
}

const KeralaMap = memo(function KeralaMap({ onDistrictSelect }: KeralaMapProps) {
    const [activeDistrict, setActiveDistrict] = useState<string | null>(null);
    const [hoveredDistrict, setHoveredDistrict] = useState<string | null>(null);

    const handleClick = useCallback((name: string) => {
        const info = KERALA_DISTRICTS[name];
        if (!info) return;
        setActiveDistrict(name);
        onDistrictSelect?.({ name, lat: info.lat, lon: info.lon, crops: info.crops, risk: info.risk });
    }, [onDistrictSelect]);

    return (
        <div className="relative w-full">
            <svg
                viewBox="0 10 265 570"
                className="w-full h-auto max-h-[680px]"
                style={{ background: "transparent" }}
            >
                {/* Ocean / water background hint */}
                <rect x="0" y="0" width="265" height="590" fill="hsl(205,60%,8%)" rx="6" />

                {Object.entries(KERALA_DISTRICTS).map(([name, d]) => {
                    const isActive = activeDistrict === name;
                    const isHovered = hoveredDistrict === name;
                    const colors = RISK_COLORS[d.risk] || RISK_COLORS.Low;
                    const fill = isActive ? colors.active : isHovered ? colors.hover : colors.fill;
                    const strokeW = isActive ? 1.5 : isHovered ? 1 : 0.5;
                    const stroke = isActive || isHovered ? "#4ade80" : "#22c55e44";

                    return (
                        <g key={name}>
                            <polygon
                                points={d.svgPoints}
                                fill={fill}
                                stroke={stroke}
                                strokeWidth={strokeW}
                                style={{ cursor: "pointer", transition: "fill 0.15s" }}
                                onClick={() => handleClick(name)}
                                onMouseEnter={() => setHoveredDistrict(name)}
                                onMouseLeave={() => setHoveredDistrict(null)}
                            />
                            {/* District label */}
                            <text
                                x={d.labelX}
                                y={d.labelY}
                                fontSize={name.length > 10 ? "6.5" : "7.5"}
                                fill={isActive ? "#fff" : "rgba(255,255,255,0.75)"}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                style={{ pointerEvents: "none", userSelect: "none" }}
                                fontWeight={isActive ? "700" : "400"}
                            >
                                {name}
                            </text>
                        </g>
                    );
                })}

                {/* Hover tooltip */}
                {hoveredDistrict && !activeDistrict && (() => {
                    const d = KERALA_DISTRICTS[hoveredDistrict];
                    return (
                        <g>
                            <rect
                                x={d.labelX - 30}
                                y={d.labelY - 28}
                                width={60}
                                height={16}
                                rx={3}
                                fill="rgba(0,0,0,0.75)"
                                stroke="#22c55e44"
                                strokeWidth={0.5}
                            />
                            <text x={d.labelX} y={d.labelY - 20} fontSize="5.5" fill="#4ade80" textAnchor="middle" dominantBaseline="middle" style={{ pointerEvents: "none" }}>
                                Click to explore
                            </text>
                        </g>
                    );
                })()}
            </svg>

            {/* Legend */}
            <div className="absolute bottom-3 left-3 flex flex-col gap-1.5 bg-card/90 backdrop-blur-sm p-2.5 rounded-lg border border-border text-xs">
                <div className="font-semibold text-[10px] text-muted-foreground uppercase tracking-wide">Risk Level</div>
                {([["Low", "#22c55e"], ["Moderate", "#f59e0b"], ["High", "#ef4444"]] as const).map(([label, color]) => (
                    <div key={label} className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-sm" style={{ background: color }} />
                        <span className="text-muted-foreground text-[10px]">{label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
});

export default KeralaMap;
