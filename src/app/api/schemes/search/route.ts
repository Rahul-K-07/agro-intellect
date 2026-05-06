import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PYTHON_SERVICE_URL =
    (process.env.PYTHON_SERVICE_URL ?? "").trim() || "http://localhost:8000";

const TIMEOUT_MS = 20_000; // 20 seconds
const MAX_RETRIES = 1;

/**
 * Fetch the Python backend with an AbortController-based timeout.
 * Returns the Response on success, throws on network error or timeout.
 */
async function fetchWithTimeout(
    url: string,
    init: RequestInit,
    timeoutMs: number,
): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        return res;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * POST /api/schemes/search
 * Proxies to the FastAPI /schemes/search endpoint with retry + timeout.
 */
export async function POST(req: NextRequest) {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json(
            { error: "Invalid request body", schemes: [], count: 0 },
            { status: 400 },
        );
    }

    const requestInit: RequestInit = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    };

    let lastError: unknown;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
            const res = await fetchWithTimeout(
                `${PYTHON_SERVICE_URL}/schemes/search`,
                requestInit,
                TIMEOUT_MS,
            );

            if (!res.ok) {
                console.error(
                    `[schemes/search] FastAPI returned ${res.status} on attempt ${attempt + 1}`,
                );
                lastError = new Error(`FastAPI error: ${res.status}`);
                // Don't retry on 4xx (client errors)
                if (res.status >= 400 && res.status < 500) break;
                continue;
            }

            const data = await res.json();
            return NextResponse.json(data);

        } catch (err: unknown) {
            lastError = err;

            const isTimeout =
                err instanceof Error &&
                (err.name === "AbortError" || err.message.includes("abort"));

            if (isTimeout) {
                console.error(
                    `[schemes/search] Request timed out after ${TIMEOUT_MS}ms (attempt ${attempt + 1})`,
                );
                // Timeouts → don't retry, fail fast
                return NextResponse.json(
                    {
                        error: "Backend timeout",
                        detail: `Python service did not respond within ${TIMEOUT_MS / 1000}s`,
                        schemes: [],
                        count: 0,
                    },
                    { status: 504 },
                );
            }

            console.error(
                `[schemes/search] Network error on attempt ${attempt + 1}:`,
                err instanceof Error ? err.message : err,
            );
            // Brief pause before retry
            if (attempt < MAX_RETRIES) await new Promise((r) => setTimeout(r, 500));
        }
    }

    // All attempts exhausted
    console.error("[schemes/search] All attempts failed. Last error:", lastError);
    return NextResponse.json(
        {
            error: "Service unavailable",
            detail: "Python backend is not reachable. Make sure the server is running on port 8000.",
            schemes: [],
            count: 0,
        },
        { status: 503 },
    );
}
