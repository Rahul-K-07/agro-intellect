import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PYTHON_SERVICE_URL =
    (process.env.PYTHON_SERVICE_URL ?? "").trim() || "http://localhost:8000";

/**
 * POST /api/crops/describe
 * Proxies to the FastAPI /crops/describe endpoint.
 * Forwards all crop dataset fields so TinyLlama generates a
 * grounded, hallucination-free description.
 */
export async function POST(req: NextRequest) {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json(
            { error: "Invalid request body" },
            { status: 400 },
        );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000); // 30s — LLM is slow

    try {
        const res = await fetch(`${PYTHON_SERVICE_URL}/crops/describe`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: controller.signal,
        });
        clearTimeout(timer);

        if (!res.ok) {
            console.error(`[crops/describe] FastAPI error: ${res.status}`);
            throw new Error(`FastAPI error: ${res.status}`);
        }

        const data = await res.json();
        return NextResponse.json(data);

    } catch (err: unknown) {
        clearTimeout(timer);

        const isTimeout =
            err instanceof Error &&
            (err.name === "AbortError" || err.message.includes("abort"));

        if (isTimeout) {
            console.error("[crops/describe] Timeout — LLM took too long");
            return NextResponse.json(
                { error: "LLM timeout", description: "" },
                { status: 504 },
            );
        }

        console.error("[crops/describe] Error:", err instanceof Error ? err.message : err);
        return NextResponse.json(
            { error: "Service unavailable", description: "" },
            { status: 503 },
        );
    }
}
