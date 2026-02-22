import { NextRequest, NextResponse } from "next/server";
import { readFileSync } from "fs";
import { join } from "path";
import Papa from "papaparse";

export const runtime = "nodejs";

interface KeralaRow {
    Plant: string;
    "Common Name": string;
    Type: string;
    "Stem / Growth Form": string;
    "Leaf Traits": string;
    "Stress Tolerance": string;
    "Special Adaptations": string;
    Vegetable: string;
    Fruit: string;
    "Medicinal Plant": string;
    "Commercial Crop": string;
    "Ornamental Plant": string;
    "Fodder Crop": string;
    "Soil Type": string;
    Rainfall: string;
    season: string;
    "Average Temperature ()": string;
    "Relative Humidity ()": string;
    NDVI: string;
    "Land Cover Type": string;
    "Soil pH": string;
    Elevation: string;
}

let cachedData: KeralaRow[] | null = null;

function loadKeralaData(): KeralaRow[] {
    if (cachedData) return cachedData;
    const csvPath = join(
        process.cwd(),
        "..",
        "Crop_dashboard Kerala - Crop_dashboard Kerala.csv (1).csv"
    );
    const csv = readFileSync(csvPath, "utf-8");
    const result = Papa.parse<KeralaRow>(csv, { header: true, skipEmptyLines: true });
    cachedData = result.data;
    return cachedData;
}

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const growthForm = searchParams.get("growthForm");
    const stressTolerance = searchParams.get("stressTolerance");
    const category = searchParams.get("category"); // vegetable|fruit|medicinal|commercial|ornamental|fodder
    const season = searchParams.get("season");
    const limit = parseInt(searchParams.get("limit") || "100");
    const action = searchParams.get("action") || "list"; // list|summary|growth-forms|stress-clusters

    try {
        const data = loadKeralaData();

        let filtered = data;

        if (growthForm) {
            filtered = filtered.filter((r) =>
                r["Stem / Growth Form"]?.toLowerCase().includes(growthForm.toLowerCase())
            );
        }
        if (stressTolerance) {
            filtered = filtered.filter((r) =>
                r["Stress Tolerance"]?.toLowerCase().includes(stressTolerance.toLowerCase())
            );
        }
        if (category) {
            const colMap: Record<string, keyof KeralaRow> = {
                vegetable: "Vegetable",
                fruit: "Fruit",
                medicinal: "Medicinal Plant",
                commercial: "Commercial Crop",
                ornamental: "Ornamental Plant",
                fodder: "Fodder Crop",
            };
            const col = colMap[category];
            if (col) filtered = filtered.filter((r) => r[col] === "1");
        }
        if (season) {
            filtered = filtered.filter((r) =>
                r.season?.toLowerCase().includes(season.toLowerCase())
            );
        }

        if (action === "growth-forms") {
            const counts: Record<string, number> = {};
            data.forEach((r) => {
                const form = r["Stem / Growth Form"]?.split(",")[0]?.trim() || "Unknown";
                const key = form.replace(/up to.*/i, "").trim();
                counts[key] = (counts[key] || 0) + 1;
            });
            const sorted = Object.entries(counts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 12)
                .map(([name, count]) => ({ name, count }));
            return NextResponse.json({ data: sorted, total: data.length });
        }

        if (action === "stress-clusters") {
            const clusters: Record<string, string[]> = {};
            data.forEach((r) => {
                const stress = r["Stress Tolerance"]?.split(",")[0]?.trim() || "General";
                if (!clusters[stress]) clusters[stress] = [];
                clusters[stress].push(r["Common Name"] || r.Plant || "");
            });
            const result = Object.entries(clusters)
                .sort((a, b) => b[1].length - a[1].length)
                .slice(0, 10)
                .map(([tolerance, crops]) => ({
                    tolerance,
                    count: crops.length,
                    crops: crops.slice(0, 5),
                }));
            return NextResponse.json({ data: result, total: data.length });
        }

        if (action === "summary") {
            return NextResponse.json({
                total: data.length,
                vegetables: data.filter((r) => r.Vegetable === "1").length,
                fruits: data.filter((r) => r.Fruit === "1").length,
                medicinal: data.filter((r) => r["Medicinal Plant"] === "1").length,
                commercial: data.filter((r) => r["Commercial Crop"] === "1").length,
                ornamental: data.filter((r) => r["Ornamental Plant"] === "1").length,
                fodder: data.filter((r) => r["Fodder Crop"] === "1").length,
            });
        }

        const resultData = filtered.slice(0, limit).map((r) => ({
            scientificName: r.Plant,
            commonName: r["Common Name"],
            growthForm: r["Stem / Growth Form"],
            stressTolerance: r["Stress Tolerance"],
            season: r.season,
            soilType: r["Soil Type"],
            rainfall: r.Rainfall,
            ndvi: r.NDVI,
            landCover: r["Land Cover Type"],
            isVegetable: r.Vegetable === "1",
            isFruit: r.Fruit === "1",
            isMedicinal: r["Medicinal Plant"] === "1",
            isCommercial: r["Commercial Crop"] === "1",
        }));

        return NextResponse.json({
            data: resultData,
            total: filtered.length,
        });
    } catch (err) {
        console.error("Kerala data error:", err);
        return NextResponse.json(
            { error: "Failed to load Kerala data" },
            { status: 500 }
        );
    }
}
