import { NextRequest, NextResponse } from "next/server";
import { readFileSync } from "fs";
import { join } from "path";
import Papa from "papaparse";

export const runtime = "nodejs";

interface ProductionRow {
    State: string;
    District: string;
    Crop: string;
    Year: string;
    Season: string;
    Area: string;
    Production: string;
    Yield: string;
}

let cachedData: ProductionRow[] | null = null;

function loadProductionData(): ProductionRow[] {
    if (cachedData) return cachedData;
    const csvPath = join(process.cwd(), "..", "India Agriculture Crop Production.csv");
    const csv = readFileSync(csvPath, "utf-8");
    const result = Papa.parse<ProductionRow>(csv, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: false,
    });
    cachedData = result.data;
    return cachedData;
}

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const state = searchParams.get("state");
    const crop = searchParams.get("crop");
    const year = searchParams.get("year");
    const action = searchParams.get("action") || "trends"; // trends|top-crops|states|years

    try {
        const data = loadProductionData();

        if (action === "states") {
            const states = [...new Set(data.map((r) => r.State).filter(Boolean))].sort();
            return NextResponse.json({ data: states });
        }

        if (action === "years") {
            const years = [
                ...new Set(data.map((r) => r.Year).filter(Boolean)),
            ].sort();
            return NextResponse.json({ data: years });
        }

        if (action === "crops") {
            let filtered = data;
            if (state) filtered = filtered.filter((r) => r.State === state);
            const crops = [...new Set(filtered.map((r) => r.Crop).filter(Boolean))].sort();
            return NextResponse.json({ data: crops });
        }

        let filtered = data;
        if (state) filtered = filtered.filter((r) => r.State === state);
        if (crop) filtered = filtered.filter((r) => r.Crop === crop);
        if (year) filtered = filtered.filter((r) => r.Year === year);

        if (action === "trends") {
            // Year-wise production aggregation
            const yearMap: Record<string, { production: number; area: number; count: number }> = {};
            filtered.forEach((r) => {
                const yr = r.Year?.trim();
                if (!yr) return;
                const prod = parseFloat(r.Production) || 0;
                const area = parseFloat(r.Area) || 0;
                if (!yearMap[yr]) yearMap[yr] = { production: 0, area: 0, count: 0 };
                yearMap[yr].production += prod;
                yearMap[yr].area += area;
                yearMap[yr].count += 1;
            });
            const trends = Object.entries(yearMap)
                .map(([year, v]) => ({
                    year,
                    production: Math.round(v.production),
                    area: Math.round(v.area),
                    yieldPerHa:
                        v.area > 0 ? parseFloat((v.production / v.area).toFixed(2)) : 0,
                }))
                .sort((a, b) => a.year.localeCompare(b.year));
            return NextResponse.json({ data: trends, filtered: filtered.length });
        }

        if (action === "top-crops") {
            const cropMap: Record<string, { production: number; area: number }> = {};
            filtered.forEach((r) => {
                const c = r.Crop?.trim();
                if (!c) return;
                const prod = parseFloat(r.Production) || 0;
                const area = parseFloat(r.Area) || 0;
                if (!cropMap[c]) cropMap[c] = { production: 0, area: 0 };
                cropMap[c].production += prod;
                cropMap[c].area += area;
            });
            const topCrops = Object.entries(cropMap)
                .map(([name, v]) => ({
                    name,
                    production: Math.round(v.production),
                    area: Math.round(v.area),
                    yieldPerHa:
                        v.area > 0 ? parseFloat((v.production / v.area).toFixed(2)) : 0,
                }))
                .sort((a, b) => b.production - a.production)
                .slice(0, 15);
            return NextResponse.json({ data: topCrops });
        }

        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    } catch (err) {
        console.error("India production data error:", err);
        return NextResponse.json(
            { error: "Failed to load production data" },
            { status: 500 }
        );
    }
}
