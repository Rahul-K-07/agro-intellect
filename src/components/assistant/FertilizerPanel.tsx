"use client";

import { useState } from "react";
import { Sprout, Loader2, AlertCircle, CheckCircle, ChevronDown } from "lucide-react";

const SOIL_TYPES = ["Loamy", "Sandy", "Clayey", "Black", "Red"];
const CROP_TYPES = ["Wheat", "Rice", "Paddy", "Cotton", "Maize", "Sugarcane", "Barley", "Millets", "Pulses", "Ground Nuts", "Oil seeds", "Tobacco", "Tomato", "Potato"];

interface FertilizerResult {
  crop: string;
  recommended_fertilizers: string[];
}

const FERTILIZER_INFO: Record<string, { desc: string; color: string }> = {
  "Urea":      { desc: "High-nitrogen fertilizer for vegetative growth", color: "from-blue-500/20 to-blue-600/10 border-blue-500/30 text-blue-300" },
  "DAP":       { desc: "Di-ammonium phosphate — promotes root development", color: "from-amber-500/20 to-amber-600/10 border-amber-500/30 text-amber-300" },
  "20-20":     { desc: "Balanced NPK for general crop nutrition", color: "from-emerald-500/20 to-emerald-600/10 border-emerald-500/30 text-emerald-300" },
  "17-17-17":  { desc: "Equal NPK ratio — ideal for mixed cropping", color: "from-teal-500/20 to-teal-600/10 border-teal-500/30 text-teal-300" },
  "14-35-14":  { desc: "High phosphorous for flowering & fruiting", color: "from-violet-500/20 to-violet-600/10 border-violet-500/30 text-violet-300" },
  "10-26-26":  { desc: "High P & K — boosts yield and disease resistance", color: "from-rose-500/20 to-rose-600/10 border-rose-500/30 text-rose-300" },
  "28-28":     { desc: "High N & P blend for intensive farming", color: "from-orange-500/20 to-orange-600/10 border-orange-500/30 text-orange-300" },
  "default":   { desc: "Balanced fertilizer for general agricultural use", color: "from-slate-500/20 to-slate-600/10 border-slate-500/30 text-slate-300" },
};

function getFertInfo(name: string) {
  return FERTILIZER_INFO[name] ?? FERTILIZER_INFO["default"];
}

export default function FertilizerPanel() {
  const [crop, setCrop] = useState("Wheat");
  const [soilType, setSoilType] = useState("Loamy");
  const [nitrogen, setNitrogen] = useState(20);
  const [potassium, setPotassium] = useState(10);
  const [phosphorous, setPhosphorous] = useState(15);
  const [temperature, setTemperature] = useState(28);
  const [humidity, setHumidity] = useState(65);
  const [moisture, setMoisture] = useState(40);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FertilizerResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("http://localhost:8000/fertilizer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crop,
          soil_data: { soil_type: soilType, nitrogen, potassium, phosphorous, temperature, humidity, moisture },
        }),
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const data: FertilizerResult = await res.json();
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to connect to the API");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* ── Form ── */}
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          {/* Crop */}
          <div className="col-span-2">
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">Crop Type</label>
            <div className="relative">
              <select
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="w-full appearance-none bg-muted border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-agro-green-500/50"
              >
                {CROP_TYPES.map((c) => <option key={c}>{c}</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
            </div>
          </div>
          {/* Soil */}
          <div className="col-span-2">
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">Soil Type</label>
            <div className="flex flex-wrap gap-2">
              {SOIL_TYPES.map((s) => (
                <button type="button" key={s} onClick={() => setSoilType(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${soilType === s ? "bg-agro-green-500/20 border-agro-green-500/50 text-agro-green-400" : "bg-muted border-border text-muted-foreground hover:border-agro-green-500/30"}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Nutrients */}
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-3">Soil Nutrients (kg/ha)</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Nitrogen", value: nitrogen, set: setNitrogen, min: 0, max: 60 },
              { label: "Potassium", value: potassium, set: setPotassium, min: 0, max: 30 },
              { label: "Phosphorous", value: phosphorous, set: setPhosphorous, min: 0, max: 50 },
            ].map(({ label, value, set, min, max }) => (
              <div key={label}>
                <label className="block text-xs text-muted-foreground mb-1">{label}</label>
                <input type="number" min={min} max={max} value={value}
                  onChange={(e) => set(Number(e.target.value))}
                  className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-agro-green-500/50" />
              </div>
            ))}
          </div>
        </div>

        {/* Climate */}
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-3">Climate Conditions</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Temp (°C)", value: temperature, set: setTemperature, min: 10, max: 50 },
              { label: "Humidity (%)", value: humidity, set: setHumidity, min: 30, max: 100 },
              { label: "Moisture (%)", value: moisture, set: setMoisture, min: 10, max: 80 },
            ].map(({ label, value, set, min, max }) => (
              <div key={label}>
                <label className="block text-xs text-muted-foreground mb-1">{label}</label>
                <input type="number" min={min} max={max} value={value}
                  onChange={(e) => set(Number(e.target.value))}
                  className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-agro-green-500/50" />
              </div>
            ))}
          </div>
        </div>

        <button type="submit" disabled={loading}
          className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-agro-green-500 hover:bg-agro-green-600 disabled:opacity-60 text-white font-semibold text-sm transition-colors">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Analysing...</> : <><Sprout className="h-4 w-4" /> Get Fertilizer Recommendations</>}
        </button>
      </form>

      {/* ── Results ── */}
      <div className="flex flex-col justify-center">
        {!result && !error && !loading && (
          <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center gap-3 opacity-50">
            <Sprout className="h-12 w-12 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Fill in the form and click<br />recommend to see results</p>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div><p className="font-medium">Error</p><p className="text-red-400/80 mt-0.5">{error}</p></div>
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-agro-green-400" />
              <h3 className="font-semibold text-foreground">
                Recommended for <span className="text-agro-green-400">{result.crop}</span>
              </h3>
            </div>
            <div className="space-y-3">
              {result.recommended_fertilizers.map((fert, i) => {
                const info = getFertInfo(fert);
                return (
                  <div key={fert}
                    className={`flex items-start gap-4 p-4 rounded-xl border bg-gradient-to-br ${info.color}`}>
                    <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-sm font-bold">
                      #{i + 1}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-foreground">{fert}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{info.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground text-center pt-2">
              Powered by RandomForest · Trained on 100,000 samples
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
