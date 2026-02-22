"use client";

import { useState, memo } from "react";
import { Activity } from "lucide-react";
import { calculateRisk } from "@/lib/risk-calculator";
import { cn } from "@/lib/utils";

const RiskIndicator = memo(function RiskIndicator() {
    const [inputs, setInputs] = useState({
        rainfall: 1200,
        temperature: 27,
        humidity: 75,
        ndvi: 0.6,
        normalRainfall: 1200,
        normalTemp: 27,
    });

    const risk = calculateRisk(inputs);

    const update = (k: string, v: number) => setInputs(p => ({ ...p, [k]: v }));

    const gaugeWidth = Math.min(100, risk.score);

    return (
        <div className="space-y-5">
            <div className="p-5 rounded-xl border border-border bg-card">
                <h3 className="font-semibold text-sm flex items-center gap-2 mb-5">
                    <Activity className="h-4 w-4 text-agro-green-400" />
                    Agricultural Risk Calculator
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
                    {[
                        { label: "Rainfall (mm)", key: "rainfall", min: 0, max: 4000, step: 50 },
                        { label: "Temperature (°C)", key: "temperature", min: 5, max: 45, step: 1 },
                        { label: "Humidity (%)", key: "humidity", min: 0, max: 100, step: 5 },
                        { label: "NDVI (0–1)", key: "ndvi", min: 0, max: 1, step: 0.05 },
                        { label: "Normal Rainfall (mm)", key: "normalRainfall", min: 0, max: 4000, step: 50 },
                        { label: "Normal Temperature (°C)", key: "normalTemp", min: 5, max: 45, step: 1 },
                    ].map(({ label, key, min, max, step }) => (
                        <div key={key}>
                            <div className="flex justify-between text-xs mb-1.5">
                                <label className="font-medium text-muted-foreground">{label}</label>
                                <span className="font-semibold text-agro-green-400">
                                    {inputs[key as keyof typeof inputs]}
                                </span>
                            </div>
                            <input
                                type="range"
                                min={min}
                                max={max}
                                step={step}
                                value={inputs[key as keyof typeof inputs]}
                                onChange={(e) => update(key, parseFloat(e.target.value))}
                                className="w-full h-1.5 bg-muted rounded-full appearance-none cursor-pointer accent-agro-green-500"
                            />
                        </div>
                    ))}
                </div>

                {/* Risk Gauge */}
                <div className={cn("p-5 rounded-xl border-2", {
                    "border-agro-green-500/40 bg-agro-green-500/5": risk.level === "Low",
                    "border-yellow-500/40 bg-yellow-500/5": risk.level === "Moderate",
                    "border-red-500/40 bg-red-500/5": risk.level === "High",
                })}>
                    <div className="flex items-center justify-between mb-3">
                        <div>
                            <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Risk Level</div>
                            <div className={cn("text-3xl font-extrabold", {
                                "text-agro-green-400": risk.level === "Low",
                                "text-yellow-400": risk.level === "Moderate",
                                "text-red-400": risk.level === "High",
                            })}>
                                {risk.level}
                            </div>
                        </div>
                        <div className="text-right">
                            <div className="text-xs text-muted-foreground">Score</div>
                            <div className="text-2xl font-bold">{risk.score}<span className="text-sm text-muted-foreground">/100</span></div>
                        </div>
                    </div>

                    {/* Gauge bar */}
                    <div className="h-3 bg-muted rounded-full overflow-hidden mb-3">
                        <div
                            className={cn("h-full rounded-full transition-all duration-500", {
                                "bg-agro-green-500": risk.level === "Low",
                                "bg-yellow-500": risk.level === "Moderate",
                                "bg-red-500": risk.level === "High",
                            })}
                            style={{ width: `${gaugeWidth}%` }}
                        />
                    </div>

                    <p className="text-xs text-muted-foreground mb-3">{risk.recommendation}</p>

                    <div className="grid grid-cols-3 gap-3">
                        {[
                            { label: "Rainfall Risk", value: risk.components.rainfallRisk, max: 40 },
                            { label: "Temp Risk", value: risk.components.temperatureRisk, max: 35 },
                            { label: "NDVI Risk", value: risk.components.ndviRisk, max: 25 },
                        ].map(({ label, value, max }) => (
                            <div key={label} className="text-center p-2 rounded-lg bg-background/50">
                                <div className="text-lg font-bold text-foreground">{value}</div>
                                <div className="text-[10px] text-muted-foreground">{label}</div>
                                <div className="text-[10px] text-muted-foreground">/ {max}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Reference scale */}
            <div className="p-4 rounded-xl border border-border bg-card">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Risk Scale Reference</h4>
                <div className="space-y-2">
                    {[
                        { label: "Low Risk (0–30)", color: "bg-agro-green-500", desc: "Favorable conditions, standard management." },
                        { label: "Moderate Risk (31–65)", color: "bg-yellow-500", desc: "Monitor crops, consider supplemental irrigation." },
                        { label: "High Risk (66–100)", color: "bg-red-500", desc: "High risk — use protective measures or delay planting." },
                    ].map(({ label, color, desc }) => (
                        <div key={label} className="flex items-start gap-2">
                            <div className={cn("h-2 w-2 rounded-full mt-1 shrink-0", color)} />
                            <div>
                                <div className="text-xs font-medium">{label}</div>
                                <div className="text-[10px] text-muted-foreground">{desc}</div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
});

export default RiskIndicator;
