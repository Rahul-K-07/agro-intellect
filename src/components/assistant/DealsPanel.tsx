"use client";

import { useState } from "react";
import { ShoppingCart, Loader2, AlertCircle, Star, ExternalLink, Plus, X, TrendingDown, Zap, Clock, Database } from "lucide-react";

interface Deal {
  product: string;
  price: number;
  store: string;
  rating: number;
  link: string;
  score: number;
  source: "live" | "cached";
  fetched_at: string;  // ISO-8601 UTC
}

interface DealsResponse {
  fertilizers: string[];
  location: string;
  deals: Deal[];
}

const STORE_COLORS: Record<string, string> = {
  "IndiaMART":    "bg-blue-500/10 text-blue-400 border-blue-500/30",
  "BigHaat":      "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  "AgroStar":     "bg-orange-500/10 text-orange-400 border-orange-500/30",
  "Ugaoo":        "bg-pink-500/10 text-pink-400 border-pink-500/30",
  "Amazon India": "bg-amber-500/10 text-amber-400 border-amber-500/30",
  "Flipkart":     "bg-blue-400/10 text-blue-300 border-blue-400/30",
  "Online Store": "bg-purple-500/10 text-purple-400 border-purple-500/30",
};

function storeStyle(store: string) {
  return STORE_COLORS[store] ?? "bg-slate-500/10 text-slate-400 border-slate-500/30";
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} className={`h-3 w-3 ${s <= Math.round(rating) ? "text-amber-400 fill-amber-400" : "text-muted-foreground"}`} />
      ))}
      <span className="text-xs text-muted-foreground ml-1">{rating.toFixed(1)}</span>
    </div>
  );
}

/** Format an ISO-8601 UTC date string like "2026-03-16T06:48:00Z" to local "HH:MM" */
function formatFetchTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function DealsPanel() {
  const [fertilizers, setFertilizers] = useState<string[]>(["Urea", "DAP"]);
  const [newFert, setNewFert] = useState("");
  const [location, setLocation] = useState("Delhi");
  const [topN, setTopN] = useState(5);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DealsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  function addFertilizer() {
    const f = newFert.trim();
    if (f && !fertilizers.includes(f)) {
      setFertilizers((prev) => [...prev, f]);
      setNewFert("");
    }
  }
  function removeFert(f: string) {
    setFertilizers((prev) => prev.filter((x) => x !== f));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fertilizers.length) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("http://localhost:8000/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fertilizer_list: fertilizers, location, top_n: topN }),
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      setResult(await res.json());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to connect to the API");
    } finally {
      setLoading(false);
    }
  }

  // Determine overall result status (live / cached / mixed)
  const liveCount  = result?.deals.filter((d) => d.source === "live").length ?? 0;
  const totalCount = result?.deals.length ?? 0;
  const allLive    = liveCount === totalCount && totalCount > 0;
  const allCached  = liveCount === 0 && totalCount > 0;
  const fetchedAt  = result?.deals[0]?.fetched_at ? formatFetchTime(result.deals[0].fetched_at) : "";

  return (
    <div className="space-y-6">
      {/* ── Form ── */}
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Fertilizer tags */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-2">Fertilizers to Search</label>
          <div className="flex flex-wrap gap-2 mb-2 min-h-[36px]">
            {fertilizers.map((f) => (
              <span key={f} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-agro-green-500/10 border border-agro-green-500/30 text-agro-green-400 text-xs font-medium">
                {f}
                <button type="button" onClick={() => removeFert(f)} className="hover:text-red-400 transition-colors">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={newFert}
              onChange={(e) => setNewFert(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addFertilizer())}
              placeholder="Add fertilizer (e.g. Vermicompost)"
              className="flex-1 bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-agro-green-500/50"
            />
            <button type="button" onClick={addFertilizer}
              className="px-3 py-2 rounded-lg bg-muted border border-border hover:border-agro-green-500/50 text-muted-foreground hover:text-agro-green-400 transition-colors">
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">Location</label>
            <input value={location} onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Delhi, Mumbai"
              className="w-full bg-muted border border-border rounded-lg px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-agro-green-500/50" />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">Top Deals</label>
            <div className="flex gap-1.5">
              {[3, 5, 10].map((n) => (
                <button type="button" key={n} onClick={() => setTopN(n)}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-medium border transition-all ${topN === n ? "bg-sky-500/20 border-sky-500/50 text-sky-400" : "bg-muted border-border text-muted-foreground hover:border-sky-500/30"}`}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button type="submit" disabled={loading || !fertilizers.length}
          className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-60 text-white font-semibold text-sm transition-colors">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Fetching live prices...</> : <><ShoppingCart className="h-4 w-4" /> Find Best Deals (Live)</>}
        </button>
      </form>

      {/* ── Error ── */}
      {error && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div><p className="font-medium">Error</p><p className="text-red-400/80 mt-0.5">{error}</p></div>
        </div>
      )}

      {/* ── Results ── */}
      {result && (
        <div className="space-y-3">
          {/* Header row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-sky-400" />
              <h3 className="font-semibold text-sm text-foreground">
                Best Deals in <span className="text-sky-400">{result.location}</span>
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {/* Live / Cached badge */}
              {allLive && (
                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-medium">
                  <Zap className="h-2.5 w-2.5" /> Live
                </span>
              )}
              {allCached && (
                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-medium">
                  <Database className="h-2.5 w-2.5" /> Cached
                </span>
              )}
              {!allLive && !allCached && (
                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 font-medium">
                  <Zap className="h-2.5 w-2.5" /> {liveCount} Live
                </span>
              )}
              {fetchedAt && (
                <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Clock className="h-2.5 w-2.5" /> {fetchedAt}
                </span>
              )}
              <span className="text-xs text-muted-foreground">{result.deals.length} results</span>
            </div>
          </div>

          <div className="space-y-2.5">
            {result.deals.map((deal, i) => (
              <div key={i} className="flex items-center gap-4 p-4 rounded-xl bg-card/60 border border-border/60 hover:border-border transition-all">
                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-xs font-bold text-sky-400">
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-foreground truncate max-w-[200px]" title={deal.product}>{deal.product}</p>
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${storeStyle(deal.store)}`}>
                      {deal.store}
                    </span>
                    {/* Source badge per deal */}
                    {deal.source === "live" ? (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">Live</span>
                    ) : (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400">Cached</span>
                    )}
                  </div>
                  <StarRating rating={deal.rating} />
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-base font-bold text-agro-green-400">₹{deal.price.toLocaleString("en-IN")}</p>
                  <a href={deal.link} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-sky-400 transition-colors mt-0.5">
                    View Product <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground text-center pt-1">
            Score = 0.6 × price − 0.3 × rating · Live prices fetched at {fetchedAt || "—"}
          </p>
        </div>
      )}
    </div>
  );
}
