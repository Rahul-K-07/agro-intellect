"use client";
import { useState, useMemo, memo } from "react";
import { Leaf, Thermometer, Droplets, CloudRain, Sun, Wind, Activity, AlertTriangle, CheckCircle, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Crop + District Data ──────────────────────────────────────────────────────
const CROPS = ["Rice","Coconut","Banana","Pepper","Coffee","Rubber","Cardamom","Tea","Tapioca","Arecanut"] as const;
type Crop = typeof CROPS[number];
const DISTRICTS = [
  "Thiruvananthapuram","Kollam","Pathanamthitta","Alappuzha","Kottayam",
  "Idukki","Ernakulam","Thrissur","Palakkad","Malappuram",
  "Kozhikode","Wayanad","Kannur","Kasaragod",
] as const;
type District = typeof DISTRICTS[number];

interface CropProfile {
  icon: string;
  optRain: [number,number]; optTemp: [number,number]; optHum: [number,number]; optNdvi: [number,number];
  sens: { heat:number; water:number; humidity:number; flood:number; disease:number };
  desc: string;
}

const CROP_DATA: Record<Crop,CropProfile> = {
  Rice:      { icon:"🌾", optRain:[1200,1800], optTemp:[22,30], optHum:[70,85], optNdvi:[0.5,0.8], sens:{heat:55,water:90,humidity:70,flood:45,disease:75}, desc:"Paddy thrives in flooded conditions with high humidity." },
  Coconut:   { icon:"🥥", optRain:[1000,2500], optTemp:[24,32], optHum:[60,90], optNdvi:[0.4,0.7], sens:{heat:60,water:65,humidity:55,flood:40,disease:50}, desc:"Highly adaptable palm; tolerates coastal humidity and wind." },
  Banana:    { icon:"🍌", optRain:[900,1800], optTemp:[24,32], optHum:[70,90], optNdvi:[0.5,0.8], sens:{heat:65,water:80,humidity:75,flood:35,disease:80}, desc:"Needs well-distributed rainfall; sensitive to waterlogging." },
  Pepper:    { icon:"🌶️", optRain:[1250,2500], optTemp:[20,30], optHum:[60,80], optNdvi:[0.4,0.7], sens:{heat:70,water:70,humidity:65,flood:60,disease:85}, desc:"Best in cool, moist hill conditions with drained soils." },
  Coffee:    { icon:"☕", optRain:[1500,2500], optTemp:[15,28], optHum:[65,85], optNdvi:[0.5,0.75], sens:{heat:80,water:75,humidity:60,flood:65,disease:70}, desc:"Shade-grown in cool highlands; heat-sensitive." },
  Rubber:    { icon:"🌳", optRain:[2000,3000], optTemp:[25,32], optHum:[75,95], optNdvi:[0.5,0.8], sens:{heat:50,water:70,humidity:80,flood:55,disease:55}, desc:"High humidity and rainfall essential for latex production." },
  Cardamom:  { icon:"🫚", optRain:[1500,4000], optTemp:[15,25], optHum:[70,95], optNdvi:[0.6,0.85], sens:{heat:85,water:80,humidity:85,flood:70,disease:80}, desc:"Grows in cool, shaded, very humid forest ecosystems." },
  Tea:       { icon:"🍃", optRain:[1400,3000], optTemp:[13,28], optHum:[75,90], optNdvi:[0.55,0.8], sens:{heat:80,water:70,humidity:80,flood:60,disease:70}, desc:"Requires cool temp and mist; grown on hill slopes." },
  Tapioca:   { icon:"🟤", optRain:[750,1200], optTemp:[25,35], optHum:[50,80], optNdvi:[0.35,0.65], sens:{heat:30,water:40,humidity:40,flood:60,disease:45}, desc:"Drought-tolerant; grows in poor soils with moderate rainfall." },
  Arecanut:  { icon:"🌴", optRain:[750,4500], optTemp:[25,32], optHum:[70,90], optNdvi:[0.4,0.7], sens:{heat:55,water:65,humidity:70,flood:50,disease:60}, desc:"Widely adaptable; susceptible to yellow leaf disease in excess humidity." },
};

const DISTRICT_DATA: Record<District,{ climate:string; note:string; bestCrops:string[] }> = {
  Thiruvananthapuram: { climate:"Tropical Coastal South",    note:"Hot humid coast; urban-peri-urban agriculture.",           bestCrops:["Coconut","Banana","Tapioca","Pepper"] },
  Kollam:             { climate:"Coastal & Midland",         note:"Cashew and coconut belt with moderate rainfall.",          bestCrops:["Coconut","Banana","Tapioca","Pepper"] },
  Pathanamthitta:     { climate:"Midland-Highland Transition",note:"Rubber heartland; hilly terrain with good rainfall.",      bestCrops:["Rubber","Coconut","Pepper","Cardamom"] },
  Alappuzha:          { climate:"Flood-Prone Lowlands",      note:"Kuttanad rice bowl — paddy-adapted systems.",              bestCrops:["Rice","Coconut"] },
  Kottayam:           { climate:"Humid Midland-Hills",       note:"Rubber capital of India; abundant rainfall.",              bestCrops:["Rubber","Coconut","Banana","Pepper"] },
  Idukki:             { climate:"High-Range Humid Hills",    note:"Excellent for spices and plantation crops.",               bestCrops:["Cardamom","Tea","Coffee","Rubber"] },
  Ernakulam:          { climate:"Urban-Peri-Urban",          note:"Commercial farming; limited agri land.",                   bestCrops:["Coconut","Banana","Tapioca"] },
  Thrissur:           { climate:"Humid Midland",             note:"Mixed zone suitable for most crops.",                      bestCrops:["Coconut","Banana","Rubber"] },
  Palakkad:           { climate:"Hot & Dry Gap Zone",        note:"Heat-prone lowland — favour drought-tolerant varieties.",  bestCrops:["Rice","Banana","Tapioca"] },
  Malappuram:         { climate:"Coastal-Midland Humid",     note:"Rice paddy and coconut dominant zone.",                   bestCrops:["Rice","Coconut","Banana","Arecanut"] },
  Kozhikode:          { climate:"Malabar Coastal Humid",     note:"Spice trade heritage — pepper and ginger belt.",           bestCrops:["Coconut","Pepper","Banana","Arecanut"] },
  Wayanad:            { climate:"Cool Highland Mist",        note:"Ideal for plantation crops in cool misty hills.",          bestCrops:["Coffee","Pepper","Tea","Cardamom"] },
  Kannur:             { climate:"Coastal-Humid North",       note:"Rainfall-rich coastal region with diverse crops.",         bestCrops:["Coconut","Arecanut","Pepper","Rice"] },
  Kasaragod:          { climate:"Diverse Agro-Zones",        note:"Varied terrain from coast to hills.",                      bestCrops:["Coconut","Arecanut","Rubber","Pepper"] },
};

// ── Simulation Engine ─────────────────────────────────────────────────────────
interface Inputs { rainfall:number; temperature:number; humidity:number; ndvi:number; normalRainfall:number; normalTemp:number; }
interface Impact { floodStress:number; heatStress:number; diseaseRisk:number; waterAvail:number; vegHealth:number; growthSuit:number; }

function clamp(v:number){ return Math.max(0,Math.min(100,v)); }
function rangeStatus(val:number,[lo,hi]:[number,number]):"optimal"|"moderate"|"poor"{
  const range = hi-lo; const margin = range*0.2;
  if(val>=lo-margin && val<=hi+margin) return val>=lo&&val<=hi?"optimal":"moderate";
  return "poor";
}

function simulate(crop:Crop, inputs:Inputs): Impact {
  const p = CROP_DATA[crop];
  const [rLo,rHi]=p.optRain, [tLo,tHi]=p.optTemp, [hLo,hHi]=p.optHum, [nLo,nHi]=p.optNdvi;
  const rMid=(rLo+rHi)/2, tMid=(tLo+tHi)/2;

  const rainExcess = Math.max(0, inputs.rainfall - rHi);
  const rainDeficit = Math.max(0, rLo - inputs.rainfall);
  const tempExcess = Math.max(0, inputs.temperature - tHi);
  const tempDeficit = Math.max(0, tLo - inputs.temperature);
  const humExcess = Math.max(0, inputs.humidity - hHi);

  const floodStress = clamp((rainExcess/rMid)*100 * (1 - p.sens.flood/150));
  const heatStress  = clamp((tempExcess/tMid)*200 * (p.sens.heat/100));
  const coldStress  = clamp((tempDeficit/tMid)*150);
  const diseaseRisk = clamp((humExcess*0.8 + rainExcess/rMid*30) * (p.sens.disease/100));
  const waterAvail  = clamp(100 - (rainDeficit/rMid)*120 + (rainExcess/rMid)*15);
  const vegHealth   = clamp(((inputs.ndvi-nLo)/(nHi-nLo))*100);
  const growthSuit  = clamp(100 - floodStress*0.3 - heatStress*0.3 - coldStress*0.2 - diseaseRisk*0.2);

  return { floodStress:Math.round(floodStress), heatStress:Math.round(heatStress+coldStress), diseaseRisk:Math.round(diseaseRisk), waterAvail:Math.round(waterAvail), vegHealth:Math.round(vegHealth), growthSuit:Math.round(growthSuit) };
}

function getDynamicResponses(crop:Crop, inputs:Inputs): string[] {
  const p = CROP_DATA[crop]; const msgs:string[]=[];
  if(inputs.rainfall > p.optRain[1]) msgs.push(`Rainfall ${inputs.rainfall}mm exceeds ${crop} optimum — flooding stress likely`);
  else if(inputs.rainfall < p.optRain[0]) msgs.push(`Rainfall ${inputs.rainfall}mm below optimum — irrigation may be needed`);
  else msgs.push(`Rainfall within optimal range for ${crop}`);
  if(inputs.temperature > p.optTemp[1]) msgs.push(`Temperature ${inputs.temperature}°C above heat threshold — growth rate reduces`);
  else if(inputs.temperature < p.optTemp[0]) msgs.push(`Cool conditions may slow ${crop} metabolic activity`);
  else msgs.push(`Temperature is ideal for ${crop} growth`);
  if(inputs.ndvi < p.optNdvi[0]) msgs.push(`Low NDVI ${inputs.ndvi.toFixed(2)} — possible nutrient stress or sparse canopy`);
  else if(inputs.ndvi > p.optNdvi[1]*1.1) msgs.push(`High NDVI suggests dense vegetation — monitor for disease`);
  else msgs.push(`Vegetation index healthy for ${crop}`);
  if(inputs.humidity > p.optHum[1]) msgs.push(`Excess humidity increases fungal disease probability`);
  return msgs;
}

// ── Sub-components ────────────────────────────────────────────────────────────
function ImpactBar({ label, value, icon, invert=false }:{ label:string; value:number; icon:React.ReactNode; invert?:boolean }){
  const score = invert ? value : (value > 50 ? value : value);
  const color = invert
    ? (value>70?"bg-red-500":value>40?"bg-yellow-500":"bg-agro-green-500")
    : (value<40?"bg-red-500":value<65?"bg-yellow-500":"bg-agro-green-500");
  const textColor = invert
    ? (value>70?"text-red-400":value>40?"text-yellow-400":"text-agro-green-400")
    : (value<40?"text-red-400":value<65?"text-yellow-400":"text-agro-green-400");
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center text-xs">
        <span className="flex items-center gap-1.5 text-muted-foreground">{icon}{label}</span>
        <span className={cn("font-bold", textColor)}>{value}%</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all duration-700 ease-out", color)} style={{width:`${value}%`}}/>
      </div>
    </div>
  );
}

function SensBar({ label, value }:{ label:string; value:number }){
  const color = value>70?"bg-red-500/80":value>50?"bg-yellow-500/80":"bg-agro-green-500/80";
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="text-muted-foreground w-36 shrink-0">{label}</span>
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full", color)} style={{width:`${value}%`}}/>
      </div>
      <span className="text-muted-foreground w-8 text-right">{value}</span>
    </div>
  );
}

function RangeCard({ label, val, range, unit }:{ label:string; val:number; range:[number,number]; unit:string }){
  const status = rangeStatus(val, range);
  const color = status==="optimal"?"text-agro-green-400 border-agro-green-500/30 bg-agro-green-500/5":status==="moderate"?"text-yellow-400 border-yellow-500/30 bg-yellow-500/5":"text-red-400 border-red-500/30 bg-red-500/5";
  const label2 = status==="optimal"?"✓ Optimal":status==="moderate"?"⚠ Moderate":"✗ Outside Range";
  return (
    <div className={cn("px-3 py-2 rounded-lg border text-xs", color)}>
      <div className="font-medium mb-0.5">{label}</div>
      <div className="text-[10px] opacity-70">Ideal: {range[0]}–{range[1]}{unit}</div>
      <div className="font-bold text-sm">{val}{unit}</div>
      <div className="text-[10px] font-medium">{label2}</div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
const RiskIndicator = memo(function RiskIndicator() {
  const [crop, setCrop] = useState<Crop>("Rice");
  const [district, setDistrict] = useState<District>("Thiruvananthapuram");
  const [inputs, setInputs] = useState<Inputs>({ rainfall:1200, temperature:27, humidity:75, ndvi:0.6, normalRainfall:1200, normalTemp:27 });

  const update = (k:keyof Inputs, v:number) => setInputs(p=>({...p,[k]:v}));
  const impact = useMemo(()=>simulate(crop, inputs),[crop,inputs]);
  const responses = useMemo(()=>getDynamicResponses(crop, inputs),[crop,inputs]);
  const cropData = CROP_DATA[crop];
  const distData = DISTRICT_DATA[district];

  const overallCondition = impact.growthSuit > 70 ? {label:"Good",color:"text-agro-green-400",border:"border-agro-green-500/40 bg-agro-green-500/5"} : impact.growthSuit > 45 ? {label:"Moderate",color:"text-yellow-400",border:"border-yellow-500/40 bg-yellow-500/5"} : {label:"Stressed",color:"text-red-400",border:"border-red-500/40 bg-red-500/5"};

  const sliders: {label:string;key:keyof Inputs;min:number;max:number;step:number;unit:string}[] = [
    {label:"Rainfall",key:"rainfall",min:0,max:5000,step:50,unit:"mm"},
    {label:"Temperature",key:"temperature",min:5,max:45,step:1,unit:"°C"},
    {label:"Humidity",key:"humidity",min:0,max:100,step:5,unit:"%"},
    {label:"NDVI",key:"ndvi",min:0,max:1,step:0.05,unit:""},
    {label:"Normal Rainfall",key:"normalRainfall",min:0,max:4000,step:50,unit:"mm"},
    {label:"Normal Temp",key:"normalTemp",min:5,max:45,step:1,unit:"°C"},
  ];

  return (
    <div className="space-y-5">
      {/* Header + Selectors */}
      <div className="p-5 rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <Activity className="h-4 w-4 text-agro-green-400"/>
            Kerala Crop Environment Impact Simulator
          </h3>
          <div className="flex gap-2 flex-wrap">
            <select value={crop} onChange={e=>setCrop(e.target.value as Crop)} className="text-xs px-3 py-1.5 rounded-lg border border-border bg-background outline-none focus:ring-2 focus:ring-agro-green-500/30 cursor-pointer">
              {CROPS.map(c=><option key={c}>{c}</option>)}
            </select>
            <select value={district} onChange={e=>setDistrict(e.target.value as District)} className="text-xs px-3 py-1.5 rounded-lg border border-border bg-background outline-none focus:ring-2 focus:ring-agro-green-500/30 cursor-pointer">
              {DISTRICTS.map(d=><option key={d}>{d}</option>)}
            </select>
          </div>
        </div>

        {/* Crop + District Context */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-agro-green-500/5 border border-agro-green-500/20">
            <span className="text-2xl">{cropData.icon}</span>
            <div>
              <div className="text-xs font-semibold text-agro-green-300">{crop}</div>
              <div className="text-[11px] text-muted-foreground">{cropData.desc}</div>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-500/5 border border-blue-500/20">
            <span className="text-2xl">📍</span>
            <div>
              <div className="text-xs font-semibold text-blue-300">{district} — {distData.climate}</div>
              <div className="text-[11px] text-muted-foreground">{distData.note}</div>
              <div className="text-[10px] text-agro-green-400 mt-1">Best: {distData.bestCrops.join(" · ")}</div>
            </div>
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {sliders.map(({label,key,min,max,step,unit})=>(
            <div key={key}>
              <div className="flex justify-between text-xs mb-1.5">
                <label className="font-medium text-muted-foreground">{label}</label>
                <span className="font-semibold text-agro-green-400">{inputs[key]}{unit}</span>
              </div>
              <input type="range" min={min} max={max} step={step} value={inputs[key]}
                onChange={e=>update(key,parseFloat(e.target.value))}
                className="w-full h-2 bg-muted rounded-full appearance-none cursor-pointer accent-agro-green-500 [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(74,222,128,0.6)]"/>
            </div>
          ))}
        </div>
      </div>

      {/* Impact Indicators + Optimal Ranges */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Impact Indicators */}
        <div className="p-5 rounded-xl border border-border bg-card space-y-3">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
            <TrendingUp className="h-3.5 w-3.5 text-agro-green-400"/>Environmental Impact Indicators
          </h4>
          <ImpactBar label="Flood Stress"      value={impact.floodStress} icon={<Droplets className="h-3 w-3"/>} invert/>
          <ImpactBar label="Heat / Cold Stress" value={impact.heatStress}  icon={<Thermometer className="h-3 w-3"/>} invert/>
          <ImpactBar label="Disease Risk"       value={impact.diseaseRisk}  icon={<AlertTriangle className="h-3 w-3"/>} invert/>
          <ImpactBar label="Water Availability" value={impact.waterAvail}   icon={<CloudRain className="h-3 w-3"/>}/>
          <ImpactBar label="Vegetation Health"  value={impact.vegHealth}    icon={<Leaf className="h-3 w-3"/>}/>
          <ImpactBar label="Growth Suitability" value={impact.growthSuit}   icon={<Sun className="h-3 w-3"/>}/>
        </div>

        {/* Optimal Ranges */}
        <div className="p-5 rounded-xl border border-border bg-card space-y-3">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
            <CheckCircle className="h-3.5 w-3.5 text-agro-green-400"/>Optimal Range Status
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <RangeCard label="Rainfall"    val={inputs.rainfall}    range={cropData.optRain} unit="mm"/>
            <RangeCard label="Temperature" val={inputs.temperature}  range={cropData.optTemp} unit="°C"/>
            <RangeCard label="Humidity"    val={inputs.humidity}     range={cropData.optHum}  unit="%"/>
            <RangeCard label="NDVI"        val={inputs.ndvi}         range={cropData.optNdvi} unit=""/>
          </div>
        </div>
      </div>

      {/* Sensitivity Profile + Live Responses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sensitivity Profile */}
        <div className="p-5 rounded-xl border border-border bg-card space-y-3">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
            <Wind className="h-3.5 w-3.5 text-agro-green-400"/>Crop Sensitivity Profile — {crop}
          </h4>
          <SensBar label="Heat Sensitivity"     value={cropData.sens.heat}/>
          <SensBar label="Water Requirement"    value={cropData.sens.water}/>
          <SensBar label="Humidity Sensitivity" value={cropData.sens.humidity}/>
          <SensBar label="Flood Vulnerability"  value={100-cropData.sens.flood}/>
          <SensBar label="Disease Vulnerability" value={cropData.sens.disease}/>
        </div>

        {/* Live Response Panel */}
        <div className="p-5 rounded-xl border border-border bg-card space-y-3">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-agro-green-400"/>Live Crop Response — {crop}
          </h4>
          <div className="space-y-2">
            {responses.map((msg,i)=>{
              const isGood=msg.includes("optimal")||msg.includes("ideal")||msg.includes("healthy");
              const isWarn=msg.includes("exceeds")||msg.includes("below")||msg.includes("excess")||msg.includes("slow");
              return (
                <div key={i} className={cn("text-[11px] px-3 py-2 rounded-lg border flex items-start gap-2",
                  isGood?"bg-agro-green-500/5 border-agro-green-500/20 text-agro-green-300":
                  isWarn?"bg-yellow-500/5 border-yellow-500/20 text-yellow-300":
                  "bg-red-500/5 border-red-500/20 text-red-300")}>
                  <span className="mt-0.5 shrink-0">{isGood?"✓":isWarn?"⚠":"✗"}</span>
                  {msg}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Final Status Card */}
      <div className={cn("p-5 rounded-xl border-2", overallCondition.border)}>
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">Crop Environmental Status</div>
            <div className={cn("text-3xl font-extrabold mt-1", overallCondition.color)}>{overallCondition.label} Conditions</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Growth Suitability</div>
            <div className="text-2xl font-bold">{impact.growthSuit}<span className="text-sm text-muted-foreground">/100</span></div>
          </div>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden mb-4">
          <div className={cn("h-full rounded-full transition-all duration-700", impact.growthSuit>70?"bg-agro-green-500":impact.growthSuit>45?"bg-yellow-500":"bg-red-500")} style={{width:`${impact.growthSuit}%`}}/>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {[
            {label:"Flood Stress",val:`${impact.floodStress}%`,good:impact.floodStress<30},
            {label:"Heat Stress",val:`${impact.heatStress}%`,good:impact.heatStress<30},
            {label:"Disease Risk",val:`${impact.diseaseRisk}%`,good:impact.diseaseRisk<30},
            {label:"Water Avail",val:`${impact.waterAvail}%`,good:impact.waterAvail>60},
          ].map(({label,val,good})=>(
            <div key={label} className="text-center p-2 rounded-lg bg-background/50">
              <div className={cn("text-lg font-bold",good?"text-agro-green-400":"text-yellow-400")}>{val}</div>
              <div className="text-[10px] text-muted-foreground">{label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

export default RiskIndicator;
