"use client";

import { useState, useRef, useEffect } from "react";
import {
    Search, Filter, Sparkles, ExternalLink, MessageCircle,
    Send, X, Loader2, ChevronDown, Building2, MapPin,
    Users, Wheat, BadgeCheck, BookOpen, ArrowRight, Bot
} from "lucide-react";

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

interface Scheme {
    name: string;
    description: string;
    benefits: string;
    eligibility: string;
    application_process: string;
    official_link: string;
    level: string;
    state: string;
    is_bpl: string;
    score: number;
}

interface ChatMessage {
    role: "user" | "assistant";
    content: string;
    sources?: string[];
    schemes?: Scheme[];
    timestamp: Date;
}

// ──────────────────────────────────────────────────────────────────────────────
// Utility
// ──────────────────────────────────────────────────────────────────────────────

const INDIAN_STATES = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
    "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
    "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
    "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

const SAMPLE_QUERIES = [
    "tractor subsidy for small farmers",
    "irrigation scheme drip sprinkler",
    "organic farming support",
    "crop insurance scheme",
    "women farmer schemes",
    "seed subsidy scheme",
];

// ──────────────────────────────────────────────────────────────────────────────
// Scheme Card
// ──────────────────────────────────────────────────────────────────────────────

function SchemeCard({ scheme, onExplain }: { scheme: Scheme; onExplain: (s: Scheme) => void }) {
    const levelColor = scheme.level === "central"
        ? "bg-blue-500/15 text-blue-300 border-blue-500/30"
        : "bg-purple-500/15 text-purple-300 border-purple-500/30";

    return (
        <div className="group relative flex flex-col gap-3 p-5 rounded-2xl border border-border/50
                        bg-card/60 hover:bg-card/90 hover:border-agro-green-500/40
                        transition-all duration-300 hover:shadow-lg hover:shadow-agro-green-900/20
                        hover:-translate-y-0.5 backdrop-blur-sm">

            {/* Header */}
            <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm leading-tight text-foreground
                                   group-hover:text-agro-green-300 transition-colors line-clamp-2">
                        {scheme.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${levelColor}`}>
                            {scheme.level === "central" ? "🏛️ Central" : "🗺️ State"}
                        </span>
                        {scheme.state && (
                            <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                <MapPin className="h-2.5 w-2.5" /> {scheme.state}
                            </span>
                        )}
                        {scheme.score < 1.0 && (
                            <span className="text-[10px] text-muted-foreground/60 ml-auto">
                                {Math.round(scheme.score * 100)}% match
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Description */}
            {scheme.description && (
                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {scheme.description}
                </p>
            )}

            {/* Benefits */}
            {scheme.benefits && (
                <div className="flex gap-2 p-2.5 rounded-lg bg-agro-green-500/8 border border-agro-green-500/20">
                    <BadgeCheck className="h-3.5 w-3.5 text-agro-green-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-agro-green-200/80 line-clamp-2 leading-relaxed">
                        {scheme.benefits}
                    </p>
                </div>
            )}

            {/* Eligibility */}
            {scheme.eligibility && (
                <div className="flex gap-2">
                    <Users className="h-3 w-3 text-muted-foreground/60 shrink-0 mt-0.5" />
                    <p className="text-[11px] text-muted-foreground/70 line-clamp-2">
                        {scheme.eligibility}
                    </p>
                </div>
            )}

            {/* Actions */}
            <div className="flex gap-2 mt-auto pt-1">
                <button
                    id={`explain-btn-${scheme.name.slice(0, 20).replace(/\s/g, "-")}`}
                    onClick={() => onExplain(scheme)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                               bg-agro-green-500/15 text-agro-green-300 border border-agro-green-500/30
                               hover:bg-agro-green-500/25 transition-all duration-200"
                >
                    <Sparkles className="h-3 w-3" /> Explain ✨
                </button>
                {scheme.official_link ? (
                    <a
                        href={scheme.official_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                                   bg-primary/10 text-primary border border-primary/30
                                   hover:bg-primary/20 transition-all duration-200 ml-auto"
                    >
                        Apply <ExternalLink className="h-3 w-3" />
                    </a>
                ) : (
                    <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs
                                     text-muted-foreground/50 ml-auto">
                        <BookOpen className="h-3 w-3" /> Dept. Office
                    </span>
                )}
            </div>
        </div>
    );
}

// ──────────────────────────────────────────────────────────────────────────────
// Explain Modal
// ──────────────────────────────────────────────────────────────────────────────

function ExplainModal({ scheme, onClose }: { scheme: Scheme | null; onClose: () => void }) {
    const [explanation, setExplanation] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!scheme) return;
        setExplanation("");
        setLoading(true);
        fetch("/api/schemes/explain", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: scheme.name,
                description: scheme.description,
                benefits: scheme.benefits,
            }),
        })
            .then((r) => r.json())
            .then((d) => setExplanation(d.explanation || ""))
            .catch(() => setExplanation("Could not generate explanation. Please try again."))
            .finally(() => setLoading(false));
    }, [scheme]);

    if (!scheme) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
             onClick={onClose}>
            <div className="relative w-full max-w-lg bg-card border border-border/60 rounded-2xl p-6 shadow-2xl
                            shadow-black/40 animate-in fade-in zoom-in-95 duration-200"
                 onClick={(e) => e.stopPropagation()}>
                <button onClick={onClose}
                        className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground">
                    <X className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-2 mb-4">
                    <div className="p-2 rounded-lg bg-agro-green-500/15 border border-agro-green-500/30">
                        <Sparkles className="h-4 w-4 text-agro-green-400" />
                    </div>
                    <div>
                        <p className="text-xs text-agro-green-400 font-medium">AI Explanation</p>
                        <h3 className="font-semibold text-sm text-foreground line-clamp-1">{scheme.name}</h3>
                    </div>
                </div>

                {loading ? (
                    <div className="flex items-center gap-2 py-8 justify-center text-muted-foreground text-sm">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>TinyLlama is explaining…</span>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div className="p-4 rounded-xl bg-agro-green-500/8 border border-agro-green-500/20">
                            <p className="text-sm text-foreground/90 leading-relaxed">{explanation}</p>
                        </div>
                        {scheme.official_link && (
                            <a
                                href={scheme.official_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl
                                           bg-agro-green-500 hover:bg-agro-green-400 text-white font-medium
                                           text-sm transition-colors"
                            >
                                Apply Now <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

// ──────────────────────────────────────────────────────────────────────────────
// Chatbot Panel
// ──────────────────────────────────────────────────────────────────────────────

function SchemeAdvisorChat() {
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            role: "assistant",
            content: "👋 Hello! I'm your AI Scheme Advisor powered by TinyLlama. Ask me anything about government agriculture schemes — subsidies, irrigation, tractor loans, organic farming support, and more!",
            timestamp: new Date(),
        },
    ]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const sendMessage = async () => {
        const text = input.trim();
        if (!text || loading) return;
        setInput("");

        const userMsg: ChatMessage = { role: "user", content: text, timestamp: new Date() };
        setMessages((prev) => [...prev, userMsg]);
        setLoading(true);

        try {
            const res = await fetch("/api/schemes/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: text, k: 5 }),
            });
            const data = await res.json();
            const aiMsg: ChatMessage = {
                role: "assistant",
                content: data.answer || "I couldn't find relevant information. Try rephrasing your question.",
                sources: data.sources || [],
                schemes: data.schemes || [],
                timestamp: new Date(),
            };
            setMessages((prev) => [...prev, aiMsg]);
        } catch {
            setMessages((prev) => [...prev, {
                role: "assistant",
                content: "Connection error. Please make sure the backend server is running.",
                timestamp: new Date(),
            }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-full">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
                {messages.map((msg, i) => (
                    <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                        {msg.role === "assistant" && (
                            <div className="shrink-0 w-7 h-7 rounded-full bg-agro-green-500/20
                                            border border-agro-green-500/30 flex items-center justify-center mt-0.5">
                                <Bot className="h-3.5 w-3.5 text-agro-green-400" />
                            </div>
                        )}
                        <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                            msg.role === "user"
                                ? "bg-agro-green-500 text-white rounded-tr-sm"
                                : "bg-muted/50 text-foreground/90 rounded-tl-sm border border-border/40"
                        }`}>
                            <p style={{ whiteSpace: "pre-wrap" }}>{msg.content}</p>
                            {msg.sources && msg.sources.length > 0 && (
                                <div className="mt-2 pt-2 border-t border-border/30">
                                    <p className="text-[10px] text-muted-foreground font-medium mb-1">Sources:</p>
                                    <div className="flex flex-wrap gap-1">
                                        {msg.sources.slice(0, 3).map((s, si) => (
                                            <span key={si}
                                                  className="text-[10px] px-1.5 py-0.5 rounded bg-agro-green-500/15
                                                             text-agro-green-300 border border-agro-green-500/30">
                                                {s.length > 30 ? s.slice(0, 30) + "…" : s}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
                {loading && (
                    <div className="flex gap-2 justify-start">
                        <div className="w-7 h-7 rounded-full bg-agro-green-500/20 border border-agro-green-500/30
                                        flex items-center justify-center mt-0.5 shrink-0">
                            <Bot className="h-3.5 w-3.5 text-agro-green-400" />
                        </div>
                        <div className="bg-muted/50 border border-border/40 rounded-2xl rounded-tl-sm px-4 py-3">
                            <div className="flex gap-1">
                                {[0, 1, 2].map((i) => (
                                    <div key={i} className="w-1.5 h-1.5 rounded-full bg-agro-green-400
                                                            animate-bounce"
                                         style={{ animationDelay: `${i * 150}ms` }} />
                                ))}
                            </div>
                        </div>
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t border-border/40">
                <div className="flex gap-2">
                    <input
                        id="scheme-advisor-input"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
                        placeholder="Ask about schemes…"
                        className="flex-1 bg-input/50 border border-border/50 rounded-xl px-3.5 py-2.5
                                   text-sm placeholder:text-muted-foreground/50 focus:outline-none
                                   focus:border-agro-green-500/60 focus:ring-1 focus:ring-agro-green-500/30
                                   transition-all"
                        disabled={loading}
                    />
                    <button
                        id="scheme-advisor-send"
                        onClick={sendMessage}
                        disabled={loading || !input.trim()}
                        className="px-3 py-2.5 rounded-xl bg-agro-green-500 hover:bg-agro-green-400
                                   disabled:opacity-40 disabled:cursor-not-allowed text-white
                                   transition-colors shrink-0"
                    >
                        <Send className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </div>
    );
}

// ──────────────────────────────────────────────────────────────────────────────
// Main Client
// ──────────────────────────────────────────────────────────────────────────────

type Tab = "search" | "profile" | "advisor";

export default function SchemesClient() {
    const [activeTab, setActiveTab] = useState<Tab>("search");
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<Scheme[]>([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const [profileResults, setProfileResults] = useState<Scheme[]>([]);
    const [profileLoading, setProfileLoading] = useState(false);
    const [explainScheme, setExplainScheme] = useState<Scheme | null>(null);
    const [hasSearched, setHasSearched] = useState(false);
    const [hasFiltered, setHasFiltered] = useState(false);

    // Profile state
    const [profile, setProfile] = useState({
        state: "",
        age: "",
        income: "",
        gender: "",
        is_bpl: false,
    });

    // ── Search ──
    const handleSearch = async (query?: string) => {
        const q = (query ?? searchQuery).trim();
        if (!q) return;
        if (query) setSearchQuery(query);
        setSearchLoading(true);
        setHasSearched(true);
        try {
            const res = await fetch("/api/schemes/search", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ query: q, k: 9 }),
            });
            const data = await res.json();
            setSearchResults(data.schemes || []);
        } catch {
            setSearchResults([]);
        } finally {
            setSearchLoading(false);
        }
    };

    // ── Profile Filter ──
    const handleProfileFilter = async () => {
        setProfileLoading(true);
        setHasFiltered(true);
        try {
            const payload: Record<string, unknown> = { k: 12 };
            if (profile.state) payload.state = profile.state;
            if (profile.age) payload.age = parseInt(profile.age);
            if (profile.income) payload.income = parseFloat(profile.income);
            if (profile.gender) payload.gender = profile.gender;
            payload.is_bpl = profile.is_bpl;

            const res = await fetch("/api/schemes/recommend", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            setProfileResults(data.schemes || []);
        } catch {
            setProfileResults([]);
        } finally {
            setProfileLoading(false);
        }
    };

    const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
        { key: "search", label: "AI Search", icon: <Search className="h-4 w-4" /> },
        { key: "profile", label: "My Profile", icon: <Filter className="h-4 w-4" /> },
        { key: "advisor", label: "Scheme Advisor", icon: <MessageCircle className="h-4 w-4" /> },
    ];

    return (
        <>
            <ExplainModal scheme={explainScheme} onClose={() => setExplainScheme(null)} />

            <div className="min-h-screen bg-background">

                {/* ── Hero ── */}
                <div className="relative overflow-hidden border-b border-border/50
                                bg-gradient-to-b from-agro-green-950/40 to-background">
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(34,197,94,0.08),transparent_70%)]" />
                    <div className="section-container py-12 relative">
                        <div className="max-w-2xl">
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full
                                            bg-agro-green-500/10 border border-agro-green-500/20 text-xs
                                            text-agro-green-300 font-medium mb-4">
                                <Building2 className="h-3.5 w-3.5" />
                                Government Support for Farmers
                            </div>
                            <h1 className="text-3xl md:text-4xl font-bold gradient-text mb-3">
                                Scheme Finder & Advisor
                            </h1>
                            <p className="text-muted-foreground text-base leading-relaxed">
                                Discover <span className="text-agro-green-400 font-medium">948+ government schemes</span>{" "}
                                — subsidies, loans, insurance, and crop support programs.
                                Search using AI or filter by your farmer profile.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="section-container py-8">
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">

                        {/* ── Left: Tabs + Content ── */}
                        <div className="space-y-5">

                            {/* Tab bar */}
                            <div className="flex gap-1 p-1 bg-muted/30 border border-border/40 rounded-xl w-fit">
                                {tabs.map((t) => (
                                    <button
                                        key={t.key}
                                        id={`tab-${t.key}`}
                                        onClick={() => setActiveTab(t.key)}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium
                                                   transition-all duration-200 ${
                                            activeTab === t.key
                                                ? "bg-card border border-border/60 text-foreground shadow-sm"
                                                : "text-muted-foreground hover:text-foreground"
                                        }`}
                                    >
                                        {t.icon}
                                        <span className="hidden sm:inline">{t.label}</span>
                                    </button>
                                ))}
                            </div>

                            {/* ── SEARCH TAB ── */}
                            {activeTab === "search" && (
                                <div className="space-y-5">
                                    {/* Search bar */}
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2
                                                               h-4 w-4 text-muted-foreground/60" />
                                            <input
                                                id="scheme-search-input"
                                                value={searchQuery}
                                                onChange={(e) => setSearchQuery(e.target.value)}
                                                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                                                placeholder="Search: tractor subsidy, irrigation scheme, organic farming…"
                                                className="w-full pl-10 pr-4 py-3 bg-input/40 border border-border/50
                                                           rounded-xl text-sm placeholder:text-muted-foreground/50
                                                           focus:outline-none focus:border-agro-green-500/60
                                                           focus:ring-1 focus:ring-agro-green-500/30 transition-all"
                                            />
                                        </div>
                                        <button
                                            id="scheme-search-btn"
                                            onClick={() => handleSearch()}
                                            disabled={searchLoading || !searchQuery.trim()}
                                            className="flex items-center gap-2 px-5 py-3 rounded-xl
                                                       bg-agro-green-500 hover:bg-agro-green-400
                                                       disabled:opacity-40 disabled:cursor-not-allowed
                                                       text-white font-medium text-sm transition-colors shrink-0"
                                        >
                                            {searchLoading
                                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                                : <Search className="h-4 w-4" />}
                                            <span className="hidden sm:inline">Search</span>
                                        </button>
                                    </div>

                                    {/* Sample chips */}
                                    {!hasSearched && (
                                        <div>
                                            <p className="text-xs text-muted-foreground/60 mb-2">Try searching for:</p>
                                            <div className="flex flex-wrap gap-2">
                                                {SAMPLE_QUERIES.map((q) => (
                                                    <button
                                                        key={q}
                                                        onClick={() => handleSearch(q)}
                                                        className="text-xs px-3 py-1.5 rounded-full border border-border/40
                                                                   text-muted-foreground hover:border-agro-green-500/50
                                                                   hover:text-agro-green-300 transition-all bg-card/40"
                                                    >
                                                        {q}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Results */}
                                    {searchLoading ? (
                                        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                                            {Array.from({ length: 6 }).map((_, i) => (
                                                <div key={i} className="h-52 rounded-2xl bg-muted/30 border
                                                                         border-border/30 animate-pulse" />
                                            ))}
                                        </div>
                                    ) : searchResults.length > 0 ? (
                                        <>
                                            <p className="text-xs text-muted-foreground/60">
                                                Found <span className="text-foreground font-medium">{searchResults.length}</span> schemes
                                                for &ldquo;<span className="text-agro-green-400">{searchQuery}</span>&rdquo;
                                            </p>
                                            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                                                {searchResults.map((s, i) => (
                                                    <SchemeCard key={i} scheme={s} onExplain={setExplainScheme} />
                                                ))}
                                            </div>
                                        </>
                                    ) : hasSearched ? (
                                        <div className="text-center py-16 text-muted-foreground/60">
                                            <Search className="h-10 w-10 mx-auto mb-3 opacity-30" />
                                            <p className="text-sm">No schemes found. Try a different keyword.</p>
                                        </div>
                                    ) : null}
                                </div>
                            )}

                            {/* ── PROFILE TAB ── */}
                            {activeTab === "profile" && (
                                <div className="space-y-5">
                                    <div className="p-5 rounded-2xl border border-border/50 bg-card/50 space-y-4">
                                        <h2 className="font-semibold text-base flex items-center gap-2">
                                            <Filter className="h-4 w-4 text-agro-green-400" />
                                            Your Farmer Profile
                                        </h2>
                                        <p className="text-xs text-muted-foreground/70">
                                            Fill in your profile to find schemes you&apos;re eligible for.
                                        </p>

                                        <div className="grid sm:grid-cols-2 gap-4">
                                            {/* State */}
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium text-muted-foreground">State</label>
                                                <div className="relative">
                                                    <select
                                                        id="profile-state"
                                                        value={profile.state}
                                                        onChange={(e) => setProfile({ ...profile, state: e.target.value })}
                                                        className="w-full appearance-none bg-input/40 border border-border/50
                                                                   rounded-xl px-3.5 py-2.5 text-sm focus:outline-none
                                                                   focus:border-agro-green-500/60 transition-all pr-8"
                                                    >
                                                        <option value="">All States</option>
                                                        {INDIAN_STATES.map((s) => (
                                                            <option key={s} value={s.toLowerCase()}>{s}</option>
                                                        ))}
                                                    </select>
                                                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2
                                                                            h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                                                </div>
                                            </div>

                                            {/* Age */}
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium text-muted-foreground">Age (years)</label>
                                                <input
                                                    id="profile-age"
                                                    type="number"
                                                    value={profile.age}
                                                    onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                                                    placeholder="e.g. 35"
                                                    min={18} max={100}
                                                    className="w-full bg-input/40 border border-border/50 rounded-xl
                                                               px-3.5 py-2.5 text-sm focus:outline-none
                                                               focus:border-agro-green-500/60 transition-all"
                                                />
                                            </div>

                                            {/* Annual Income */}
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium text-muted-foreground">Annual Income (₹)</label>
                                                <input
                                                    id="profile-income"
                                                    type="number"
                                                    value={profile.income}
                                                    onChange={(e) => setProfile({ ...profile, income: e.target.value })}
                                                    placeholder="e.g. 50000"
                                                    className="w-full bg-input/40 border border-border/50 rounded-xl
                                                               px-3.5 py-2.5 text-sm focus:outline-none
                                                               focus:border-agro-green-500/60 transition-all"
                                                />
                                            </div>

                                            {/* Gender */}
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium text-muted-foreground">Gender</label>
                                                <div className="relative">
                                                    <select
                                                        id="profile-gender"
                                                        value={profile.gender}
                                                        onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                                                        className="w-full appearance-none bg-input/40 border border-border/50
                                                                   rounded-xl px-3.5 py-2.5 text-sm focus:outline-none
                                                                   focus:border-agro-green-500/60 transition-all pr-8"
                                                    >
                                                        <option value="">Any</option>
                                                        <option value="male">Male</option>
                                                        <option value="female">Female</option>
                                                        <option value="transgender">Transgender</option>
                                                    </select>
                                                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2
                                                                            h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                                                </div>
                                            </div>
                                        </div>

                                        {/* BPL checkbox */}
                                        <label className="flex items-center gap-3 cursor-pointer group w-fit">
                                            <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center
                                                            transition-all ${profile.is_bpl
                                                    ? "bg-agro-green-500 border-agro-green-500"
                                                    : "border-border/60 group-hover:border-agro-green-500/50"}`}
                                                 onClick={() => setProfile({ ...profile, is_bpl: !profile.is_bpl })}>
                                                {profile.is_bpl && (
                                                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                    </svg>
                                                )}
                                            </div>
                                            <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                                                I am Below Poverty Line (BPL)
                                            </span>
                                        </label>

                                        <button
                                            id="profile-filter-btn"
                                            onClick={handleProfileFilter}
                                            disabled={profileLoading}
                                            className="flex items-center gap-2 px-5 py-2.5 rounded-xl
                                                       bg-agro-green-500 hover:bg-agro-green-400
                                                       disabled:opacity-40 text-white font-medium text-sm
                                                       transition-colors"
                                        >
                                            {profileLoading
                                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                                : <ArrowRight className="h-4 w-4" />}
                                            Find My Schemes
                                        </button>
                                    </div>

                                    {/* Profile Results */}
                                    {profileLoading ? (
                                        <div className="grid sm:grid-cols-2 gap-4">
                                            {Array.from({ length: 6 }).map((_, i) => (
                                                <div key={i} className="h-52 rounded-2xl bg-muted/30 border
                                                                         border-border/30 animate-pulse" />
                                            ))}
                                        </div>
                                    ) : profileResults.length > 0 ? (
                                        <>
                                            <p className="text-xs text-muted-foreground/60">
                                                <span className="text-foreground font-medium">{profileResults.length}</span> schemes match your profile
                                            </p>
                                            <div className="grid sm:grid-cols-2 gap-4">
                                                {profileResults.map((s, i) => (
                                                    <SchemeCard key={i} scheme={s} onExplain={setExplainScheme} />
                                                ))}
                                            </div>
                                        </>
                                    ) : hasFiltered ? (
                                        <div className="text-center py-12 text-muted-foreground/60">
                                            <Wheat className="h-10 w-10 mx-auto mb-3 opacity-30" />
                                            <p className="text-sm">No schemes found for this profile. Try adjusting your filters.</p>
                                        </div>
                                    ) : null}
                                </div>
                            )}

                            {/* ── ADVISOR TAB (mobile) ── */}
                            {activeTab === "advisor" && (
                                <div className="lg:hidden h-[500px] rounded-2xl border border-border/50
                                                bg-card/50 overflow-hidden flex flex-col">
                                    <div className="px-4 py-3 border-b border-border/40 flex items-center gap-2">
                                        <Bot className="h-4 w-4 text-agro-green-400" />
                                        <span className="font-medium text-sm">Scheme Advisor</span>
                                        <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full
                                                         bg-agro-green-500/15 text-agro-green-400
                                                         border border-agro-green-500/30">
                                            TinyLlama · RAG
                                        </span>
                                    </div>
                                    <SchemeAdvisorChat />
                                </div>
                            )}
                        </div>

                        {/* ── Right: Chatbot (desktop) ── */}
                        <div className="hidden lg:flex flex-col h-[calc(100vh-200px)] sticky top-20
                                        rounded-2xl border border-border/50 bg-card/50 overflow-hidden">
                            <div className="px-4 py-3 border-b border-border/40 flex items-center gap-2 shrink-0">
                                <div className="p-1.5 rounded-lg bg-agro-green-500/15 border border-agro-green-500/30">
                                    <Bot className="h-3.5 w-3.5 text-agro-green-400" />
                                </div>
                                <div>
                                    <p className="font-semibold text-sm">Scheme Advisor</p>
                                    <p className="text-[10px] text-muted-foreground/60">TinyLlama · RAG · 948 schemes</p>
                                </div>
                                <span className="ml-auto w-2 h-2 rounded-full bg-agro-green-400 animate-pulse" />
                            </div>
                            <SchemeAdvisorChat />
                        </div>

                    </div>
                </div>
            </div>
        </>
    );
}
