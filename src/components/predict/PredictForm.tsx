"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { Loader2, MapPin, Thermometer, Droplets, CloudRain, Leaf,
         AlertCircle, Sun, FlaskConical, Edit2, Check, RefreshCw, Zap, Search } from "lucide-react";
import { cn } from "@/lib/utils";

const SOIL_TYPES = ["Loamy","Sandy loam","Clay","Red loam","Alluvial","Black cotton","Laterite","Sandy"];
const LAND_COVER_TYPES = ["Agriculture","Forest","Shrubland","Grassland","Wetland","Urban","Barren"];
const SEASONS = ["Kharif","Rabi","Zaid","Whole Year"];
type WField = "temperature"|"humidity"|"rainfall"|"solar_radiation"|"soil_temperature"|"evapotranspiration";
const W_FIELDS: WField[] = ["temperature","humidity","rainfall","solar_radiation","soil_temperature","evapotranspiration"];
const W_LABELS: Record<WField,string> = {
  temperature:"Temperature (°C)", humidity:"Humidity (%)", rainfall:"Rainfall (mm)",
  solar_radiation:"Solar Radiation (kWh/m²/day)", soil_temperature:"Soil Temperature (°C)",
  evapotranspiration:"Evapotranspiration (mm/day)"
};
const W_ICONS: Record<WField, React.ReactNode> = {
  temperature: <Thermometer className="h-3 w-3"/>,
  humidity: <Droplets className="h-3 w-3"/>,
  rainfall: <CloudRain className="h-3 w-3"/>,
  solar_radiation: <Sun className="h-3 w-3"/>,
  soil_temperature: <Leaf className="h-3 w-3"/>,
  evapotranspiration: <RefreshCw className="h-3 w-3"/>
};

interface WeatherValues { temperature:number; humidity:number; rainfall:number; solar_radiation:number; soil_temperature:number; evapotranspiration:number; }
interface CombinedResponse { combined:WeatherValues; forecast:WeatherValues|null; historical:WeatherValues|null; source:string; }

const DEFAULT_VALS: Record<WField,string> = { temperature:"28", humidity:"75", rainfall:"1200", solar_radiation:"5.0", soil_temperature:"25", evapotranspiration:"3.5" };

interface Props { onResults:(r:unknown,w:unknown,n:unknown)=>void; isLoading:boolean; setIsLoading:(v:boolean)=>void; }

export default function PredictForm({ onResults, isLoading, setIsLoading }: Props) {
  const [soilType,setSoilType] = useState("Loamy");
  const [landCover,setLandCover] = useState("Agriculture");
  const [season,setSeason] = useState("Kharif");
  const [elevation,setElevation] = useState("300");
  const [ph,setPh] = useState("6.5");
  const [locationQuery,setLocationQuery] = useState("");
  const [lat,setLat] = useState("10.8505");
  const [lon,setLon] = useState("76.2711");
  const [predMonth,setPredMonth] = useState(() => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; });
  const [autoMode,setAutoMode] = useState(true);
  const [fetchingW,setFetchingW] = useState(false);
  const [weatherData,setWeatherData] = useState<CombinedResponse|null>(null);
  const [overrides,setOverrides] = useState<Partial<Record<WField,boolean>>>({});
  const [overrideVals,setOverrideVals] = useState<Record<WField,string>>(DEFAULT_VALS);
  const [editingField,setEditingField] = useState<WField|null>(null);
  const [manualAll,setManualAll] = useState<Record<WField,string>>(DEFAULT_VALS);
  const [useManualNdvi,setUseManualNdvi] = useState(false);
  const [manualNdvi,setManualNdvi] = useState("0.65");
  const [ndviFetched,setNdviFetched] = useState<number|null>(null);
  const [fetchingNdvi,setFetchingNdvi] = useState(false);
  const [error,setError] = useState<string|null>(null);
  const debounceRef  = useRef<ReturnType<typeof setTimeout>|null>(null);
  const geoDebounce  = useRef<ReturnType<typeof setTimeout>|null>(null);

  // ── Geocoding ─────────────────────────────────────────────────────────────
  const [resolvedPlace, setResolvedPlace] = useState<string|null>(null);
  const [geocoding,     setGeocoding]     = useState(false);

  useEffect(() => {
    if (locationQuery.trim().length < 3) return;
    if (geoDebounce.current) clearTimeout(geoDebounce.current);
    geoDebounce.current = setTimeout(async () => {
      setGeocoding(true);
      try {
        const res  = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(locationQuery.trim())}&count=1&language=en&format=json`);
        const data = await res.json();
        const r    = data?.results?.[0];
        if (!r) return;
        setLat(String(r.latitude));
        setLon(String(r.longitude));
        setResolvedPlace(`${r.name}${r.admin1 ? ", " + r.admin1 : ""}${r.country_code ? " (" + r.country_code + ")" : ""}`);
      } catch { /* silent — user can set lat/lon manually */ }
      finally { setGeocoding(false); }
    }, 700);
    return () => { if (geoDebounce.current) clearTimeout(geoDebounce.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationQuery]);

  const fetchCombined = useCallback(async (la:string,lo:string,month:string) => {
    const la_n = parseFloat(la), lo_n = parseFloat(lo);
    if (isNaN(la_n)||isNaN(lo_n)) return;
    const m = parseInt(month.split("-")[1]);
    setFetchingW(true); setError(null);
    try {
      const res = await fetch(`/api/weather-combined?lat=${la_n}&lon=${lo_n}&month=${m}`);
      const data: CombinedResponse = await res.json();
      if (!res.ok) throw new Error((data as {error?:string}).error || "Failed");
      setWeatherData(data);
      const c = data.combined;
      setOverrideVals({ temperature:String(c.temperature), humidity:String(c.humidity), rainfall:String(c.rainfall), solar_radiation:String(c.solar_radiation), soil_temperature:String(c.soil_temperature), evapotranspiration:String(c.evapotranspiration) });
    } catch(e) { setError(`Weather fetch failed: ${e instanceof Error ? e.message : "error"}. Use manual mode.`); }
    finally { setFetchingW(false); }
  }, []);

  useEffect(() => {
    if (!autoMode) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchCombined(lat,lon,predMonth), 800);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [lat,lon,predMonth,autoMode,fetchCombined]);

  const fetchNdvi = useCallback(async () => {
    setFetchingNdvi(true); setError(null);
    try {
      const res = await fetch(`/api/ndvi?lat=${lat}&lon=${lon}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setNdviFetched(data.ndvi);
    } catch { setError("NDVI fetch failed. Use manual override."); setUseManualNdvi(true); }
    finally { setFetchingNdvi(false); }
  }, [lat,lon]);

  const getVal = (f:WField): number => {
    if (!autoMode) return parseFloat(manualAll[f])||0;
    if (overrides[f]) return parseFloat(overrideVals[f])||0;
    return weatherData?.combined?.[f] ?? (parseFloat(overrideVals[f]) || 0);
  };

  const handleSubmit = async (e:React.FormEvent) => {
    e.preventDefault(); setError(null); setIsLoading(true);
    const ndvi = useManualNdvi ? parseFloat(manualNdvi) : (ndviFetched ?? parseFloat(manualNdvi));
    try {
      const res = await fetch("/api/predict", { method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ soilType,landCover,season, lat:parseFloat(lat), lon:parseFloat(lon),
          elevation:parseFloat(elevation), ph:parseFloat(ph), ndvi,
          temperature:getVal("temperature"), humidity:getVal("humidity"), rainfall:getVal("rainfall"),
          solarRadiation:getVal("solar_radiation"), soil_temperature:getVal("soil_temperature"),
          evapotranspiration:getVal("evapotranspiration") }) });
      const data = await res.json();
      onResults(data.predictions||data, { temperature:getVal("temperature"),humidity:getVal("humidity"),rainfall:getVal("rainfall") }, { ndvi });
    } catch { setError("Prediction failed. Please try again."); }
    finally { setIsLoading(false); }
  };

  const sourceLabel = weatherData?.source === "combined" ? "⚡ Combined (Forecast + 10yr History)"
    : weatherData?.source === "forecast_only" ? "🌤 Forecast Only"
    : weatherData?.source === "historical_only" ? "📊 Historical Only" : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Field Parameters */}
      <div className="p-5 rounded-xl border border-border bg-card space-y-4">
        <h3 className="font-semibold text-sm flex items-center gap-2"><Leaf className="h-4 w-4 text-agro-green-400"/>Field Parameters</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {([["Soil Type",SOIL_TYPES,soilType,setSoilType],["Land Cover",LAND_COVER_TYPES,landCover,setLandCover],["Season",SEASONS,season,setSeason]] as [string,string[],string,(v:string)=>void][]).map(([lbl,opts,val,set])=>(
            <div key={lbl}>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{lbl}</label>
              <select value={val} onChange={e=>set(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none">
                {opts.map(o=><option key={o}>{o}</option>)}
              </select>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Elevation (m)</label>
            <input type="number" value={elevation} onChange={e=>setElevation(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"/>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block flex items-center gap-1"><FlaskConical className="h-3 w-3 text-agro-green-400"/>Soil pH</label>
            <input type="number" min="0" max="14" step="0.1" value={ph} onChange={e=>setPh(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"/>
          </div>
        </div>
      </div>

      {/* Location */}
      <div className="p-5 rounded-xl border border-border bg-card space-y-4">
        <h3 className="font-semibold text-sm flex items-center gap-2"><MapPin className="h-4 w-4 text-agro-green-400"/>Location</h3>

        {/* Place name search with geocoding */}
        <div className="relative">
          <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
            {geocoding ? <Loader2 className="h-3.5 w-3.5 text-muted-foreground animate-spin"/> : <Search className="h-3.5 w-3.5 text-muted-foreground/60"/>}
          </div>
          <input
            type="text"
            placeholder="Type a place name to auto-resolve coordinates…"
            value={locationQuery}
            onChange={e => { setLocationQuery(e.target.value); setResolvedPlace(null); }}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"
          />
        </div>

        {/* Resolved location badge */}
        {resolvedPlace && (
          <div className="flex items-center gap-2 text-[11px] px-3 py-1.5 rounded-lg bg-agro-green-500/10 border border-agro-green-500/20 text-agro-green-300">
            <MapPin className="h-3 w-3 shrink-0"/>
            <span className="font-medium">Resolved:</span> {resolvedPlace}
            <span className="ml-auto text-muted-foreground/60">{parseFloat(lat).toFixed(4)}°N, {parseFloat(lon).toFixed(4)}°E</span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div><label className="text-xs font-medium text-muted-foreground mb-1.5 block">Latitude</label><input type="number" step="0.0001" value={lat} onChange={e=>setLat(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"/></div>
          <div><label className="text-xs font-medium text-muted-foreground mb-1.5 block">Longitude</label><input type="number" step="0.0001" value={lon} onChange={e=>setLon(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"/></div>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Prediction Month</label>
          <input type="month" value={predMonth} onChange={e=>setPredMonth(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:ring-2 focus:ring-agro-green-500/30 outline-none"/>
        </div>
      </div>

      {/* Weather Data */}
      <div className="p-5 rounded-xl border border-border bg-card space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-semibold text-sm flex items-center gap-2"><Zap className="h-4 w-4 text-agro-green-400"/>Weather Data</h3>
          <div className="flex items-center gap-2">
            <button type="button" onClick={()=>setAutoMode(true)} className={cn("text-xs px-3 py-1.5 rounded-lg border transition-all",autoMode?"bg-agro-green-500/20 text-agro-green-300 border-agro-green-500/40":"border-border text-muted-foreground hover:bg-white/5")}>Auto Fetch</button>
            <button type="button" onClick={()=>setAutoMode(false)} className={cn("text-xs px-3 py-1.5 rounded-lg border transition-all",!autoMode?"bg-agro-green-500/20 text-agro-green-300 border-agro-green-500/40":"border-border text-muted-foreground hover:bg-white/5")}>Manual</button>
          </div>
        </div>

        {autoMode && (
          <>
            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" onClick={()=>fetchCombined(lat,lon,predMonth)} disabled={fetchingW} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-agro-green-500/10 hover:bg-agro-green-500/20 text-agro-green-400 text-xs font-medium transition-colors disabled:opacity-50">
                {fetchingW ? <Loader2 className="h-3 w-3 animate-spin"/> : <RefreshCw className="h-3 w-3"/>} Refresh
              </button>
              {sourceLabel && !fetchingW && <span className="text-[11px] px-2 py-1 rounded-full bg-agro-green-500/10 text-agro-green-300 border border-agro-green-500/20">{sourceLabel}</span>}
              {fetchingW && <span className="text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin"/>Fetching forecast + 10yr history…</span>}
            </div>

            {weatherData && (
              <div className="rounded-xl border border-border/60 overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border/40 bg-muted/30">
                      <th className="text-left px-3 py-2 text-muted-foreground font-medium">Parameter</th>
                      <th className="text-right px-3 py-2 text-blue-400 font-medium">Forecast</th>
                      <th className="text-right px-3 py-2 text-emerald-400 font-medium">Historical</th>
                      <th className="text-right px-3 py-2 text-agro-green-300 font-medium">Final</th>
                      <th className="px-2 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {W_FIELDS.map(f => {
                      const fcVal = weatherData.forecast?.[f];
                      const hiVal = weatherData.historical?.[f];
                      const finalVal = overrides[f] ? parseFloat(overrideVals[f]) : weatherData.combined[f];
                      const isEditing = editingField === f;
                      return (
                        <tr key={f} className="border-b border-border/30 last:border-0 hover:bg-white/[0.02] transition-colors">
                          <td className="px-3 py-2.5 text-foreground/80 flex items-center gap-1.5">{W_ICONS[f]}{W_LABELS[f].split(" (")[0]}</td>
                          <td className="text-right px-3 py-2.5 text-blue-300/70">{fcVal != null ? fcVal : "—"}</td>
                          <td className="text-right px-3 py-2.5 text-emerald-300/70">{hiVal != null ? hiVal : "—"}</td>
                          <td className="text-right px-3 py-2.5">
                            {isEditing ? (
                              <input type="number" step="0.1" value={overrideVals[f]}
                                onChange={e=>setOverrideVals(p=>({...p,[f]:e.target.value}))}
                                className="w-20 px-2 py-0.5 rounded border border-agro-green-500/40 bg-background text-right text-xs outline-none focus:ring-1 focus:ring-agro-green-500/30"/>
                            ) : (
                              <span className={cn("font-medium", overrides[f] && "text-yellow-300")}>{finalVal}</span>
                            )}
                          </td>
                          <td className="px-2 py-2.5">
                            {isEditing ? (
                              <button type="button" onClick={()=>{ setOverrides(p=>({...p,[f]:true})); setEditingField(null); }} className="p-1 rounded text-agro-green-400 hover:bg-agro-green-500/10"><Check className="h-3 w-3"/></button>
                            ) : (
                              <button type="button" onClick={()=>{ if(overrides[f]){ setOverrides(p=>({...p,[f]:false})); } else { setEditingField(f); } }}
                                className={cn("p-1 rounded transition-colors",overrides[f]?"text-yellow-400 hover:bg-yellow-500/10":"text-muted-foreground/50 hover:text-muted-foreground hover:bg-white/5")}>
                                <Edit2 className="h-3 w-3"/>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {!weatherData && !fetchingW && <p className="text-xs text-muted-foreground">Weather will auto-fetch when location and month are set.</p>}
          </>
        )}

        {!autoMode && (
          <div className="grid grid-cols-2 gap-3">
            {W_FIELDS.map(f=>(
              <div key={f}>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">{W_LABELS[f]}</label>
                <input type="number" step="0.1" value={manualAll[f]} onChange={e=>setManualAll(p=>({...p,[f]:e.target.value}))}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none focus:ring-2 focus:ring-agro-green-500/30"/>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* NDVI */}
      <div className="p-5 rounded-xl border border-border bg-card space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm flex items-center gap-2"><Droplets className="h-4 w-4 text-agro-green-400"/>NDVI</h3>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={useManualNdvi} onChange={e=>setUseManualNdvi(e.target.checked)} className="rounded"/>
            <span className="text-xs text-muted-foreground">Use manual</span>
          </label>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={fetchNdvi} disabled={fetchingNdvi} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-agro-green-500/10 hover:bg-agro-green-500/20 text-agro-green-400 text-xs font-medium transition-colors disabled:opacity-50">
            {fetchingNdvi ? <Loader2 className="h-3 w-3 animate-spin"/> : <Leaf className="h-3 w-3"/>} Fetch NDVI
          </button>
          {ndviFetched !== null && <span className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs"><Leaf className="h-3 w-3"/>NDVI: {ndviFetched.toFixed(3)}</span>}
        </div>
        <div className={cn("transition-opacity",!useManualNdvi&&"opacity-50 pointer-events-none")}>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">NDVI Value (0.0–1.0)</label>
          <input type="number" min="0" max="1" step="0.01" value={manualNdvi} onChange={e=>setManualNdvi(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none focus:ring-2 focus:ring-agro-green-500/30"/>
          <div className="flex gap-2 mt-2">
            {([["Low (<0.3)","0.2","red"],["Moderate","0.45","yellow"],["High (>0.6)","0.72","green"]] as [string,string,string][]).map(([label,val,color])=>(
              <button key={val} type="button" onClick={()=>setManualNdvi(val)} className={cn("text-[10px] px-2 py-1 rounded border transition-colors",color==="green"?"border-green-500/30 text-green-400 hover:bg-green-500/10":color==="yellow"?"border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/10":"border-red-500/30 text-red-400 hover:bg-red-500/10")}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      {error && <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm"><AlertCircle className="h-4 w-4 shrink-0"/>{error}</div>}

      <button type="submit" disabled={isLoading} className="w-full py-3.5 rounded-xl bg-agro-green-500 hover:bg-agro-green-600 text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60">
        {isLoading ? <><Loader2 className="h-4 w-4 animate-spin"/>Predicting Crops...</> : "🌾 Predict Best Crops"}
      </button>
    </form>
  );
}
