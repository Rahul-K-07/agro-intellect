"use client";

import { useState, useCallback } from "react";
import { Loader2, MapPin, Thermometer, Droplets, CloudRain, Leaf, AlertCircle, Sun, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

const SOIL_TYPES = ["Loamy", "Sandy loam", "Clay", "Red loam", "Alluvial", "Black cotton", "Laterite", "Sandy"];
const LAND_COVER_TYPES = ["Agriculture", "Forest", "Shrubland", "Grassland", "Wetland", "Urban", "Barren"];
const SEASONS = ["Kharif", "Rabi", "Zaid", "Whole Year"];

interface WeatherData {
    temperature: number;
    humidity: number;
    precipitation: number;
}

interface FormState {
    soilType: string;
    landCover: string;
    season: string;
    locationQuery: string;
    lat: string;
    lon: string;
    useManualWeather: boolean;
    manualTemp: string;
    manualHumidity: string;
    manualRainfall: string;
    useManualNdvi: boolean;
    manualNdvi: string;
    elevation: string;
    ph: string;
    useManualSolar: boolean;
    manualSolar: string;
}

interface PredictFormProps {
    onResults: (results: unknown, weather: unknown, ndvi: unknown) => void;
    isLoading: boolean;
    setIsLoading: (v: boolean) => void;
}

export default function PredictForm({ onResults, isLoading, setIsLoading }: PredictFormProps) {
    const [form, setForm] = useState<FormState>({
        soilType: "Loamy",
        landCover: "Agriculture",
        season: "Kharif",
        locationQuery: "",
        lat: "10.8505",
        lon: "76.2711",
        useManualWeather: false,
        manualTemp: "28",
        manualHumidity: "75",
        manualRainfall: "1200",
        useManualNdvi: false,
        manualNdvi: "0.65",
        elevation: "300",
        ph: "6.5",
        useManualSolar: false,
        manualSolar: "5.0",
    });

    const [weatherFetched, setWeatherFetched] = useState<WeatherData | null>(null);
    const [ndviFetched, setNdviFetched] = useState<number | null>(null);
    const [solarFetched, setSolarFetched] = useState<number | null>(null);
    const [fetchingWeather, setFetchingWeather] = useState(false);
    const [fetchingNdvi, setFetchingNdvi] = useState(false);
    const [fetchingSolar, setFetchingSolar] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const update = (key: keyof FormState, value: string | boolean) =>
        setForm((p) => ({ ...p, [key]: value }));

    const fetchWeather = useCallback(async () => {
        setFetchingWeather(true);
        setError(null);
        try {
            const q = form.locationQuery.trim();
            const url = q
                ? `/api/weather?query=${encodeURIComponent(q)}`
                : `/api/weather?lat=${form.lat}&lon=${form.lon}`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.error) throw new Error(data.error);
            setWeatherFetched({
                temperature: data.weather.temperature,
                humidity: data.weather.humidity,
                precipitation: data.weather.precipitation * 10 || 100,
            });
            // Sync resolved coordinates back so NDVI / solar / elevation
            // fetches use the actual location, not the stale defaults.
            if (data.location?.lat != null && data.location?.lon != null) {
                setForm((p) => ({
                    ...p,
                    lat: String(data.location.lat),
                    lon: String(data.location.lon),
                }));
            }
        } catch {
            setError("Weather fetch failed. Use manual override.");
            update("useManualWeather", true);
        } finally {
            setFetchingWeather(false);
        }
    }, [form.locationQuery, form.lat, form.lon]);

    const fetchNdvi = useCallback(async () => {
        setFetchingNdvi(true);
        setError(null);
        try {
            const res = await fetch(`/api/ndvi?lat=${form.lat}&lon=${form.lon}`);
            const data = await res.json();
            if (data.error) throw new Error(data.error);
            setNdviFetched(data.ndvi);
        } catch {
            setError("NDVI fetch failed. Use manual override.");
            update("useManualNdvi", true);
        } finally {
            setFetchingNdvi(false);
        }
    }, [form.lat, form.lon]);

    const fetchSolar = useCallback(async () => {
        setFetchingSolar(true);
        setError(null);
        try {
            // NASA POWER has ~5-day lag; use 7 days ago to guarantee data
            const d = new Date();
            d.setDate(d.getDate() - 7);
            const date = d.toISOString().slice(0, 10).replace(/-/g, "");
            const lat = parseFloat(form.lat);
            const lon = parseFloat(form.lon);
            if (isNaN(lat) || isNaN(lon)) throw new Error("Invalid coordinates");
            const url =
                `https://power.larc.nasa.gov/api/temporal/daily/point` +
                `?parameters=ALLSKY_SFC_SW_DWN&community=AG` +
                `&longitude=${lon}&latitude=${lat}` +
                `&start=${date}&end=${date}&format=JSON`;
            const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
            const data = await res.json();
            const val = data?.properties?.parameter?.ALLSKY_SFC_SW_DWN?.[date];
            if (val == null || val === -999 || isNaN(Number(val)))
                throw new Error("No valid solar data returned");
            setSolarFetched(parseFloat(Number(val).toFixed(2)));
        } catch {
            setError("Solar radiation fetch failed. Please enter manually.");
            update("useManualSolar", true);
        } finally {
            setFetchingSolar(false);
        }
    }, [form.lat, form.lon]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        const temperature = form.useManualWeather ? parseFloat(form.manualTemp) : (weatherFetched?.temperature || parseFloat(form.manualTemp));
        const humidity = form.useManualWeather ? parseFloat(form.manualHumidity) : (weatherFetched?.humidity || parseFloat(form.manualHumidity));
        const rainfall = form.useManualWeather ? parseFloat(form.manualRainfall) : (weatherFetched?.precipitation || parseFloat(form.manualRainfall));
        const ndvi = form.useManualNdvi ? parseFloat(form.manualNdvi) : (ndviFetched || parseFloat(form.manualNdvi));
        const solarRadiation = form.useManualSolar
            ? parseFloat(form.manualSolar)
            : (solarFetched ?? parseFloat(form.manualSolar));
        const ph = parseFloat(form.ph);

        try {
            const res = await fetch("/api/predict", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    soilType: form.soilType,
                    landCover: form.landCover,
                    season: form.season,
                    temperature,
                    humidity,
                    rainfall,
                    ndvi,
                    lat: parseFloat(form.lat),
                    lon: parseFloat(form.lon),
                    elevation: parseFloat(form.elevation),
                    solarRadiation,
                    ph,
                }),
            });
            const data = await res.json();
            onResults(
                data.predictions || data,
                { temperature, humidity, rainfall },
                { ndvi }
            );
        } catch {
            setError("Prediction failed. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Soil & Environment */}
            <div className="p-5 rounded-xl border border-border bg-card space-y-4">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                    <Leaf className="h-4 w-4 text-agro-green-400" /> Field Parameters
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Soil Type</label>
                        <select
                            value={form.soilType}
                            onChange={(e) => update("soilType", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 focus:border-agro-green-500 outline-none"
                        >
                            {SOIL_TYPES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Land Cover</label>
                        <select
                            value={form.landCover}
                            onChange={(e) => update("landCover", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 focus:border-agro-green-500 outline-none"
                        >
                            {LAND_COVER_TYPES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Season</label>
                        <select
                            value={form.season}
                            onChange={(e) => update("season", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 focus:border-agro-green-500 outline-none"
                        >
                            {SEASONS.map((s) => <option key={s}>{s}</option>)}
                        </select>
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Elevation (m)</label>
                        <input
                            type="number"
                            value={form.elevation}
                            onChange={(e) => update("elevation", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"
                        />
                    </div>
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1.5 block flex items-center gap-1">
                            <FlaskConical className="h-3 w-3 text-agro-green-400" /> Soil pH
                        </label>
                        <input
                            type="number"
                            min="0"
                            max="14"
                            step="0.1"
                            value={form.ph}
                            onChange={(e) => update("ph", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"
                        />
                        <p className="text-[10px] text-muted-foreground mt-1">Range 0–14 · neutral = 7.0</p>
                    </div>
                </div>
            </div>

            {/* Location */}
            <div className="p-5 rounded-xl border border-border bg-card space-y-4">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-agro-green-400" /> Location
                </h3>
                <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                        Place Name (or use coordinates below)
                    </label>
                    <input
                        type="text"
                        placeholder="e.g. Thiruvananthapuram, Kerala"
                        value={form.locationQuery}
                        onChange={(e) => update("locationQuery", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"
                    />
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Latitude</label>
                        <input
                            type="number"
                            step="0.0001"
                            value={form.lat}
                            onChange={(e) => update("lat", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"
                        />
                    </div>
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Longitude</label>
                        <input
                            type="number"
                            step="0.0001"
                            value={form.lon}
                            onChange={(e) => update("lon", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"
                        />
                    </div>
                </div>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={fetchWeather}
                        disabled={fetchingWeather}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-agro-green-500/10 hover:bg-agro-green-500/20 text-agro-green-400 text-xs font-medium transition-colors disabled:opacity-50"
                    >
                        {fetchingWeather ? <Loader2 className="h-3 w-3 animate-spin" /> : <Thermometer className="h-3 w-3" />}
                        Fetch Weather
                    </button>
                    <button
                        type="button"
                        onClick={fetchNdvi}
                        disabled={fetchingNdvi}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-agro-green-500/10 hover:bg-agro-green-500/20 text-agro-green-400 text-xs font-medium transition-colors disabled:opacity-50"
                    >
                        {fetchingNdvi ? <Loader2 className="h-3 w-3 animate-spin" /> : <Leaf className="h-3 w-3" />}
                        Fetch NDVI
                    </button>
                </div>
                {(weatherFetched || ndviFetched) && (
                    <div className="flex flex-wrap gap-3 text-xs">
                        {weatherFetched && (
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-agro-green-500/10 text-agro-green-400">
                                <Thermometer className="h-3 w-3" /> {weatherFetched.temperature}°C · {weatherFetched.humidity}% RH
                            </div>
                        )}
                        {ndviFetched !== null && (
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400">
                                <Leaf className="h-3 w-3" /> NDVI: {ndviFetched.toFixed(3)}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Manual Weather Override */}
            <div className="p-5 rounded-xl border border-border bg-card space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                        <CloudRain className="h-4 w-4 text-agro-green-400" /> Weather Override
                    </h3>
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.useManualWeather}
                            onChange={(e) => update("useManualWeather", e.target.checked)}
                            className="rounded"
                        />
                        <span className="text-xs text-muted-foreground">Use manual</span>
                    </label>
                </div>
                <div className={cn("grid grid-cols-3 gap-3 transition-opacity", !form.useManualWeather && "opacity-50 pointer-events-none")}>
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Temp (°C)</label>
                        <input type="number" value={form.manualTemp} onChange={(e) => update("manualTemp", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none focus:ring-2 focus:ring-agro-green-500/30" />
                    </div>
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Humidity (%)</label>
                        <input type="number" value={form.manualHumidity} onChange={(e) => update("manualHumidity", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none focus:ring-2 focus:ring-agro-green-500/30" />
                    </div>
                    <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Rainfall (mm)</label>
                        <input type="number" value={form.manualRainfall} onChange={(e) => update("manualRainfall", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none focus:ring-2 focus:ring-agro-green-500/30" />
                    </div>
                </div>
            </div>

            {/* Manual NDVI Override */}
            <div className="p-5 rounded-xl border border-border bg-card space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                        <Droplets className="h-4 w-4 text-agro-green-400" /> NDVI Override
                    </h3>
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.useManualNdvi}
                            onChange={(e) => update("useManualNdvi", e.target.checked)}
                            className="rounded"
                        />
                        <span className="text-xs text-muted-foreground">Use manual</span>
                    </label>
                </div>
                <div className={cn("transition-opacity", !form.useManualNdvi && "opacity-50 pointer-events-none")}>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">NDVI Value (0.0 – 1.0)</label>
                    <input type="number" min="0" max="1" step="0.01"
                        value={form.manualNdvi} onChange={(e) => update("manualNdvi", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none focus:ring-2 focus:ring-agro-green-500/30" />
                    <div className="flex gap-2 mt-2">
                        {[["Low (<0.3)", "0.2", "red"], ["Moderate (0.3–0.6)", "0.45", "yellow"], ["High (>0.6)", "0.72", "green"]].map(([label, val, color]) => (
                            <button key={val} type="button" onClick={() => update("manualNdvi", val)}
                                className={cn("text-[10px] px-2 py-1 rounded border transition-colors",
                                    color === "green" ? "border-green-500/30 text-green-400 hover:bg-green-500/10" :
                                        color === "yellow" ? "border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/10" :
                                            "border-red-500/30 text-red-400 hover:bg-red-500/10"
                                )}>
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Solar Radiation */}
            <div className="p-5 rounded-xl border border-border bg-card space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                        <Sun className="h-4 w-4 text-agro-green-400" /> Solar Radiation
                    </h3>
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.useManualSolar}
                            onChange={(e) => update("useManualSolar", e.target.checked)}
                            className="rounded"
                        />
                        <span className="text-xs text-muted-foreground">Enter manually</span>
                    </label>
                </div>

                {/* Fetch button — visible when not in manual mode */}
                {!form.useManualSolar && (
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={fetchSolar}
                            disabled={fetchingSolar}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-agro-green-500/10 hover:bg-agro-green-500/20 text-agro-green-400 text-xs font-medium transition-colors disabled:opacity-50"
                        >
                            {fetchingSolar ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sun className="h-3 w-3" />}
                            Fetch Solar (NASA POWER)
                        </button>
                        {solarFetched !== null && (
                            <span className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-yellow-500/10 text-yellow-400 text-xs">
                                <Sun className="h-3 w-3" /> {solarFetched} kWh/m²/day
                            </span>
                        )}
                    </div>
                )}

                {/* Manual input — shown when manual mode is on OR after fetch fails */}
                <div className={cn("transition-opacity", !form.useManualSolar && "opacity-50 pointer-events-none")}>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">
                        Enter Solar Radiation (kWh/m²/day)
                    </label>
                    <input
                        type="number"
                        min="0"
                        max="30"
                        step="0.1"
                        value={form.manualSolar}
                        onChange={(e) => update("manualSolar", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none focus:ring-2 focus:ring-agro-green-500/30"
                    />
                    <p className="text-[10px] text-muted-foreground mt-1">
                        Use approximate value (e.g., 4–6 for Kerala region)
                    </p>
                </div>
            </div>

            {error && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {error}
                </div>
            )}

            <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 rounded-xl bg-agro-green-500 hover:bg-agro-green-600 text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
                {isLoading ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Predicting Crops...</>
                ) : (
                    "🌾 Predict Best Crops"
                )}
            </button>
        </form>
    );
}
