import { NextRequest, NextResponse } from "next/server";

// NDVI approximation using open-access MODIS/Sentinel estimates via Open-Meteo or mock
// GEE requires server-side Python auth; this route returns static approximation
// or uses user-supplied coordinates to generate estimate
export const runtime = "nodejs";

function estimateNDVI(lat: number, lon: number): number {
    // Kerala coast/tropics rough approximation based on biome
    // Actual GEE integration would replace this
    const isKerala =
        lat >= 8.0 && lat <= 12.8 && lon >= 74.8 && lon <= 77.4;
    if (isKerala) {
        // Tropical humid – generally high vegetation
        return 0.55 + Math.sin(lat * 0.4) * 0.12;
    }
    // Other Indian regions
    const normalized = (lat - 8) / 30;
    return Math.max(0.15, Math.min(0.85, 0.4 + normalized * 0.2));
}

function ndviLabel(
    ndvi: number
): { label: string; color: string; description: string } {
    if (ndvi > 0.6)
        return {
            label: "High",
            color: "green",
            description: "Dense, healthy vegetation",
        };
    if (ndvi >= 0.3)
        return {
            label: "Moderate",
            color: "yellow",
            description: "Moderate vegetation, may need monitoring",
        };
    return {
        label: "Low",
        color: "red",
        description: "Sparse vegetation or stressed crops",
    };
}

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const lat = parseFloat(searchParams.get("lat") || "");
    const lon = parseFloat(searchParams.get("lon") || "");

    if (isNaN(lat) || isNaN(lon)) {
        return NextResponse.json(
            { error: "Provide valid lat and lon" },
            { status: 400 }
        );
    }

    // Attempt to use Open-Meteo land surface for rough NDVI proxy
    // (open-access, no key needed)
    let ndvi: number;
    try {
        const res = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=precipitation_sum,et0_fao_evapotranspiration&forecast_days=7`,
            { next: { revalidate: 3600 } }
        );
        if (res.ok) {
            const data = await res.json();
            const rain = data?.daily?.precipitation_sum?.[0] ?? 0;
            const et0 = data?.daily?.et0_fao_evapotranspiration?.[0] ?? 3;
            // Rough NDVI proxy from P/ET ratio
            const ratio = rain / (et0 + 0.001);
            ndvi = Math.min(0.9, Math.max(0.05, 0.2 + ratio * 0.06));
        } else {
            ndvi = estimateNDVI(lat, lon);
        }
    } catch {
        ndvi = estimateNDVI(lat, lon);
    }

    const health = ndviLabel(ndvi);

    return NextResponse.json(
        {
            ndvi: parseFloat(ndvi.toFixed(3)),
            health,
            coordinates: { lat, lon },
            periodDays: 30,
            source: "Estimated (Open-Meteo proxy / biome model)",
            note: "For precise NDVI, connect Google Earth Engine with authenticated service account.",
        },
        {
            headers: {
                "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
            },
        }
    );
}
