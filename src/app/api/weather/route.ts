import { NextRequest, NextResponse } from "next/server";

const WEATHERSTACK_API_KEY = "ab2ca6d81e95d95c24848ffc947ed841";
const WEATHERSTACK_BASE = "http://api.weatherstack.com/current";

export const runtime = "edge";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query");
    const lat = searchParams.get("lat");
    const lon = searchParams.get("lon");

    const location = query || (lat && lon ? `${lat},${lon}` : null);

    if (!location) {
        return NextResponse.json(
            { error: "Provide query (place name) or lat+lon" },
            { status: 400 }
        );
    }

    try {
        const url = `${WEATHERSTACK_BASE}?access_key=${WEATHERSTACK_API_KEY}&query=${encodeURIComponent(location)}&units=m`;
        const res = await fetch(url, { next: { revalidate: 900 } }); // 15 min cache

        if (!res.ok) throw new Error("Weatherstack API error");

        const data = await res.json();

        if (data.error) {
            return NextResponse.json({ error: data.error.info }, { status: 400 });
        }

        const current = data.current;
        const loc = data.location;

        return NextResponse.json(
            {
                location: {
                    name: loc?.name || location,
                    region: loc?.region || "",
                    country: loc?.country || "",
                    lat: parseFloat(loc?.lat || lat || "0"),
                    lon: parseFloat(loc?.lon || lon || "0"),
                },
                weather: {
                    temperature: current.temperature,
                    feelsLike: current.feelslike,
                    humidity: current.humidity,
                    windSpeed: current.wind_speed,
                    pressure: current.pressure,
                    precipitation: current.precip,
                    uvIndex: current.uv_index,
                    visibility: current.visibility,
                    cloudCover: current.cloudcover,
                    description: current.weather_descriptions?.[0] || "Unknown",
                    icon: current.weather_icons?.[0] || null,
                    observedAt: current.observation_time,
                },
            },
            {
                headers: {
                    "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
                },
            }
        );
    } catch (err) {
        console.error("Weather fetch error:", err);
        return NextResponse.json(
            { error: "Failed to fetch weather data. Use manual override." },
            { status: 500 }
        );
    }
}
