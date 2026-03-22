import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || "http://localhost:8000";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const res = await fetch(`${PYTHON_SERVICE_URL}/schemes/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(50000),
        });
        if (!res.ok) throw new Error(`FastAPI error: ${res.status}`);
        const data = await res.json();
        return NextResponse.json(data);
    } catch (err: unknown) {
        console.error("Scheme chat proxy error:", err);
        return NextResponse.json({
            answer: "The AI Scheme Advisor is currently unavailable. Please use the Search tab to find schemes.",
            sources: [],
            schemes: [],
        });
    }
}
