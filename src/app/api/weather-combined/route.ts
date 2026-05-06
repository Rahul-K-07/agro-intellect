import { NextRequest, NextResponse } from "next/server";

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const ARCHIVE_URL  = "https://archive-api.open-meteo.com/v1/archive";

// Only params available in the Forecast API daily endpoint
const FORECAST_DAILY  = "temperature_2m_max,temperature_2m_min,precipitation_sum,shortwave_radiation_sum,et0_fao_evapotranspiration";
// Hourly params fetched alongside (for humidity + soil temp)
const FORECAST_HOURLY = "relative_humidity_2m,soil_temperature_0cm";
// ERA5 archive daily params (more comprehensive)
const ARCHIVE_DAILY   = "temperature_2m_max,temperature_2m_min,precipitation_sum,shortwave_radiation_sum,et0_fao_evapotranspiration,relative_humidity_2m_mean,soil_temperature_0_to_7cm_mean";

interface WeatherValues {
    temperature: number; humidity: number; rainfall: number;
    solar_radiation: number; soil_temperature: number; evapotranspiration: number;
}

const signal15s = () => AbortSignal.timeout(15_000);

function mean(arr: (number | null | undefined)[]): number {
    const v = arr.filter((x): x is number => x != null && Number.isFinite(x));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}
function total(arr: (number | null | undefined)[]): number {
    return arr.filter((x): x is number => x != null && Number.isFinite(x)).reduce((a, b) => a + b, 0);
}
function mj2kwh(mj: number) { return +(mj / 3.6).toFixed(2); }
function lastDay(year: number, month: number) { return new Date(year, month, 0).getDate(); }
function pad2(n: number) { return String(n).padStart(2, "0"); }

// ── Forecast (16 days) ───────────────────────────────────────────────────────
async function getForecastWeather(lat: number, lon: number): Promise<WeatherValues> {
    const url = `${FORECAST_URL}?latitude=${lat}&longitude=${lon}` +
        `&daily=${FORECAST_DAILY}&hourly=${FORECAST_HOURLY}&forecast_days=16&timezone=auto`;
    const res = await fetch(url, { signal: signal15s(), next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`Forecast ${res.status}: ${(await res.text()).slice(0, 200)}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = await res.json();
    const d = data?.daily, h = data?.hourly;
    if (!d?.time?.length) throw new Error("Empty forecast response");

    const temps = (d.temperature_2m_max as number[]).map((mx, i) => (mx + d.temperature_2m_min[i]) / 2);
    return {
        temperature:        +mean(temps).toFixed(1),
        humidity:           +mean(h?.relative_humidity_2m   ?? []).toFixed(1),
        rainfall:           +total(d.precipitation_sum).toFixed(1),
        solar_radiation:    mj2kwh(mean(d.shortwave_radiation_sum)),
        soil_temperature:   +mean(h?.soil_temperature_0cm   ?? []).toFixed(1),
        evapotranspiration: +mean(d.et0_fao_evapotranspiration).toFixed(2),
    };
}

// ── Historical — ONE call covering 5 years, filter by month ──────────────────
async function getHistoricalWeather(lat: number, lon: number, month: number): Promise<WeatherValues> {
    const endYear   = new Date().getFullYear() - 1;   // last complete year
    const startYear = endYear - 4;                     // 5 years back
    const url = `${ARCHIVE_URL}?latitude=${lat}&longitude=${lon}` +
        `&start_date=${startYear}-01-01&end_date=${endYear}-12-31` +
        `&daily=${ARCHIVE_DAILY}&timezone=auto`;

    const res = await fetch(url, { signal: signal15s(), next: { revalidate: 86400 } });
    if (!res.ok) throw new Error(`Archive ${res.status}: ${(await res.text()).slice(0, 200)}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = await res.json();
    const d = data?.daily;
    if (!d?.time?.length) throw new Error("Empty archive response");

    // Filter indices to only the target month
    const mm = pad2(month);
    const idx = (d.time as string[]).reduce<number[]>((acc, date, i) => {
        if (date.slice(5, 7) === mm) acc.push(i);
        return acc;
    }, []);
    if (!idx.length) throw new Error("No archive data for that month");

    const get = (arr: number[]) => idx.map(i => arr[i]);

    const temps = get(d.temperature_2m_max).map((mx, j) => (mx + get(d.temperature_2m_min)[j]) / 2);

    // Group precipitation by year-month and sum per month, then average across years
    const byYearMonth: Record<string, number[]> = {};
    idx.forEach(i => {
        const ym = (d.time as string[])[i].slice(0, 7);
        if (!byYearMonth[ym]) byYearMonth[ym] = [];
        const v = d.precipitation_sum[i];
        if (v != null && Number.isFinite(v)) byYearMonth[ym].push(v);
    });
    const monthlyRain = Object.values(byYearMonth).map(vals => vals.reduce((a, b) => a + b, 0));

    return {
        temperature:        +mean(temps).toFixed(1),
        humidity:           +mean(get(d.relative_humidity_2m_mean)).toFixed(1),
        rainfall:           +mean(monthlyRain).toFixed(1),
        solar_radiation:    mj2kwh(mean(get(d.shortwave_radiation_sum))),
        soil_temperature:   +mean(get(d.soil_temperature_0_to_7cm_mean)).toFixed(1),
        evapotranspiration: +mean(get(d.et0_fao_evapotranspiration)).toFixed(2),
    };
}

// ── 60/40 blend ──────────────────────────────────────────────────────────────
function blend(fc: WeatherValues | null, hist: WeatherValues | null): { combined: WeatherValues; source: string } {
    if (!fc && !hist) throw new Error("Both sources unavailable");
    if (!fc)   return { combined: hist!,  source: "historical_only" };
    if (!hist) return { combined: fc,     source: "forecast_only"   };

    const keys: (keyof WeatherValues)[] = ["temperature","humidity","rainfall","solar_radiation","soil_temperature","evapotranspiration"];
    const combined = {} as WeatherValues;
    for (const k of keys) combined[k] = +(0.6 * hist[k] + 0.4 * fc[k]).toFixed(2);
    return { combined, source: "combined" };
}

// ── Handler ───────────────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
    const sp    = new URL(req.url).searchParams;
    const lat   = parseFloat(sp.get("lat")   ?? "");
    const lon   = parseFloat(sp.get("lon")   ?? "");
    const month = parseInt(sp.get("month")   ?? "");

    if (isNaN(lat) || isNaN(lon) || isNaN(month) || month < 1 || month > 12)
        return NextResponse.json({ error: "Provide lat, lon, month (1-12)" }, { status: 400 });

    const [fcResult, histResult] = await Promise.allSettled([
        getForecastWeather(lat, lon),
        getHistoricalWeather(lat, lon, month),
    ]);

    const forecast   = fcResult.status   === "fulfilled" ? fcResult.value   : null;
    const historical = histResult.status === "fulfilled" ? histResult.value : null;

    // Surface any API errors for debugging
    if (!forecast && !historical) {
        const e1 = fcResult.status   === "rejected" ? String((fcResult.reason   as Error).message) : "";
        const e2 = histResult.status === "rejected" ? String((histResult.reason as Error).message) : "";
        return NextResponse.json({ error: `Both APIs failed`, fc: e1, hist: e2 }, { status: 502 });
    }

    const { combined, source } = blend(forecast, historical);
    return NextResponse.json(
        { combined, forecast, historical, source },
        { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200" } },
    );
}
