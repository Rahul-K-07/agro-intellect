import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || "http://localhost:8000";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const res = await fetch(`${PYTHON_SERVICE_URL}/schemes/assistant`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(60000),
        });
        if (!res.ok) throw new Error(`FastAPI error: ${res.status}`);
        const data = await res.json();
        return NextResponse.json(data);
    } catch (err: unknown) {
        console.error("Scheme assistant proxy error:", err);
        return NextResponse.json({
            summary: "The AI Scheme Assistant is currently unavailable. Please try again shortly.",
            eligibility: [],
            documents: [],
            steps: [],
            apply_link: "",
        });
    }
}
