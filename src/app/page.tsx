import Link from "next/link";
import {
    ArrowRight, Brain, BarChart2, Map, Satellite,
    Leaf, CloudRain, Database, Zap, TrendingDown,
    Users, AlertTriangle, CheckCircle2, ChevronRight, Building2,
} from "lucide-react";

/* ─────────────────────────── DATA ─────────────────────────── */

const stats = [
    { value: "₹1.5L Cr", label: "Lost annually by Indian farmers to poor crop choices", color: "text-red-400" },
    { value: "58%", label: "Of rural India's workforce depends on agriculture", color: "text-yellow-400" },
    { value: "40%", label: "Yield gap between actual and potential crop output", color: "text-orange-400" },
    { value: "< 5%", label: "Farmers with access to real-time agri-intelligence", color: "text-agro-green-400" },
];

const problems = [
    {
        icon: CloudRain,
        title: "Climate Unpredictability",
        desc: "Erratic monsoons, unseasonal frost, and rising temperatures wipe out entire harvests. Farmers plant based on intuition — without any real forecast integration.",
    },
    {
        icon: Brain,
        title: "Zero AI Advisory at Ground Level",
        desc: "Most crop advisory still happens through government pamphlets or phone helplines. There is no personalised, data-driven recommendation engine accessible to ordinary farmers.",
    },
    {
        icon: Database,
        title: "Fragmented Agricultural Data",
        desc: "Decades of yield data, satellite imagery, soil surveys, and weather records exist — but in separate silos. No unified platform connects them for actionable insight.",
    },
    {
        icon: TrendingDown,
        title: "Declining Farmer Incomes",
        desc: "Choosing the wrong crop for a season — or the wrong variety for local soil — can cost a family their entire annual income. Better decisions need better tools.",
    },
];

const solution = [
    { step: "01", title: "Enter Your Field Details", desc: "Soil type, land cover, season, and coordinates of your field." },
    { step: "02", title: "Auto-Fetch Live Conditions", desc: "Real-time weather (temperature, humidity, rainfall) + NDVI satellite vegetation index — no manual entry needed." },
    { step: "03", title: "AI Prediction Runs", desc: "RandomForest model trained on 400+ crop species recommends your top 10 best-fit crops with probability scores." },
    { step: "04", title: "Understand Why", desc: "SHAP explainability shows the top 3 factors driving each recommendation — full transparency." },
];

const features = [
    {
        icon: Brain,
        title: "AI Crop Prediction",
        desc: "RandomForest model trained on 400+ crop species. Enter soil, season, weather — get your top 10 recommendations with confidence scores and SHAP explainability.",
        href: "/predict",
        color: "from-agro-green-500/20 to-agro-green-700/5",
        badge: "ML · SHAP",
        cta: "Try Prediction",
    },
    {
        icon: BarChart2,
        title: "India Yield Analytics",
        desc: "Decade-long crop production trends across all Indian states and districts. Compare crops, filter by region, and identify volatility patterns at a glance.",
        href: "/analysis",
        color: "from-blue-500/20 to-blue-700/5",
        badge: "Big Data",
        cta: "Explore Charts",
    },
    {
        icon: Satellite,
        title: "NDVI Vegetation Index",
        desc: "Satellite-derived NDVI scores give a real-time health check of your field. High (>0.6), Moderate (0.3–0.6), or Low (<0.3) — instantly know your vegetation status.",
        href: "/predict",
        color: "from-emerald-500/20 to-emerald-700/5",
        badge: "Satellite",
        cta: "Check NDVI",
    },
    {
        icon: Map,
        title: "Kerala District Intelligence",
        desc: "Click any of the 14 Kerala districts to see best crops, annual production, seasonal risk, and agricultural stress indicators — all on an interactive map.",
        href: "/kerala-map",
        color: "from-yellow-500/20 to-yellow-700/5",
        badge: "Interactive",
        cta: "Open Map",
    },
    {
        icon: Building2,
        title: "Government Scheme Advisor",
        desc: "Discover 948+ agriculture government schemes with AI-powered RAG search. Filter by state, age, income & BPL status, then chat with the TinyLlama Scheme Advisor.",
        href: "/schemes",
        color: "from-violet-500/20 to-violet-700/5",
        badge: "RAG · AI",
        cta: "Find Schemes",
    },
];

const techHighlights = [
    { name: "RandomForest", icon: "🌲", detail: "Ensemble of decision trees for 400+ crop classification" },
    { name: "SHAP", icon: "🔍", detail: "Explainable AI — top-3 feature contributions per prediction" },
    { name: "Weatherstack API", icon: "🌦️", detail: "Real-time weather by city name or coordinates" },
    { name: "NDVI (GEE)", icon: "🛰️", detail: "30-day satellite vegetation health via Google Earth Engine" },
    { name: "RAG · ChromaDB", icon: "🏛️", detail: "948 schemes indexed with sentence-transformers + TinyLlama" },
    { name: "Kerala Dataset", icon: "🌿", detail: "300+ Kerala crops with traits, stress tolerance & NDVI" },
    { name: "India Ag CSV", icon: "📊", detail: "State-district-crop yield data spanning 20+ years" },
];

/* ─────────────────────────── PAGE ─────────────────────────── */

export default function HomePage() {
    return (
        <div className="flex flex-col min-h-screen">

            {/* ── HERO ─────────────────────────────────────────────── */}
            <section className="relative min-h-screen flex items-center overflow-hidden">
                {/* Ambient blobs */}
                <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-agro-green-950/40 -z-10" />
                <div className="absolute inset-0 -z-10">
                    <div className="absolute top-1/3 left-1/4 w-[500px] h-[500px] bg-agro-green-500/6 rounded-full blur-[120px]" />
                    <div className="absolute bottom-1/4 right-1/5 w-96 h-96 bg-agro-green-400/5 rounded-full blur-[100px]" />
                </div>
                {/* Dot grid */}
                <div className="absolute inset-0 -z-10 opacity-[0.04]"
                    style={{ backgroundImage: "radial-gradient(hsl(142 76% 45%) 1px, transparent 1px)", backgroundSize: "32px 32px" }} />

                <div className="section-container w-full py-24 lg:py-32">
                    <div className="max-w-5xl mx-auto">
                        {/* Eyebrow */}
                        <div className="flex justify-center mb-8">
                            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-agro-green-500/30 bg-agro-green-500/10 text-agro-green-400 text-sm font-medium">
                                <span className="flex h-2 w-2 rounded-full bg-agro-green-400 animate-pulse" />
                                Built for Indian Agriculture · Kerala &amp; National Scale
                            </span>
                        </div>

                        {/* Headline */}
                        <h1 className="text-center text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-extrabold tracking-tight leading-[1.05] mb-6">
                            <span className="gradient-text">NicheAtlas</span>
                            <span className="text-foreground"> AI</span>
                        </h1>

                        {/* Tagline */}
                        <p className="text-center text-xl sm:text-2xl text-muted-foreground max-w-3xl mx-auto leading-relaxed mb-4">
                            The AI-powered crop intelligence platform India's farmers have always needed —
                            but never had.
                        </p>
                        <p className="text-center text-base text-muted-foreground/70 max-w-2xl mx-auto mb-10">
                            Combining <strong className="text-agro-green-400/90">RandomForest machine learning</strong>,{" "}
                            <strong className="text-agro-green-400/90">real-time weather</strong>,{" "}
                            <strong className="text-agro-green-400/90">satellite NDVI</strong>, and{" "}
                            <strong className="text-agro-green-400/90">20+ years of yield history</strong>{" "}
                            into one fast, beautiful, explainable advisory system.
                        </p>

                        {/* CTAs */}
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
                            <Link href="/predict"
                                className="group flex items-center gap-2 px-8 py-4 rounded-xl bg-agro-green-500 hover:bg-agro-green-600 text-white font-semibold text-base transition-all shadow-xl shadow-agro-green-500/20 hover:shadow-agro-green-500/35 hover:-translate-y-0.5">
                                🌾 Get My Crop Prediction
                                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                            </Link>
                            <Link href="/analysis"
                                className="flex items-center gap-2 px-8 py-4 rounded-xl border border-border hover:border-agro-green-500/40 bg-card/60 hover:bg-card text-foreground font-semibold text-base transition-all">
                                <BarChart2 className="h-4 w-4 text-agro-green-400" />
                                Explore Yield Data
                            </Link>
                        </div>

                        {/* Mini stats */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            {[
                                { value: "400+", label: "Crop Species" },
                                { value: "20 Yrs", label: "Yield History" },
                                { value: "14", label: "Kerala Districts" },
                                { value: "Live", label: "Weather + NDVI" },
                            ].map(({ value, label }) => (
                                <div key={label} className="text-center p-4 rounded-xl border border-border/50 bg-card/30">
                                    <div className="text-2xl font-extrabold text-agro-green-400 mb-1">{value}</div>
                                    <div className="text-xs text-muted-foreground">{label}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* ── WHY WE BUILT THIS ────────────────────────────────── */}
            <section className="py-24 bg-gradient-to-b from-card/60 to-card/20 border-y border-border/50">
                <div className="section-container">
                    <div className="max-w-6xl mx-auto">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                            {/* Left: story */}
                            <div>
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 text-red-400 text-xs font-semibold uppercase tracking-wider mb-5">
                                    Why We Built This
                                </div>
                                <h2 className="text-4xl font-extrabold mb-6 leading-tight">
                                    Indian agriculture is in crisis —
                                    <span className="text-red-400"> and data is the cure.</span>
                                </h2>
                                <div className="space-y-5 text-muted-foreground leading-relaxed text-[15px]">
                                    <p>
                                        India has <strong className="text-foreground">1.4 billion people</strong> to feed,
                                        but its farmers — who make up <strong className="text-foreground">58% of the workforce</strong> —
                                        are making million-rupee crop decisions based on experience, habit, and word of mouth.
                                    </p>
                                    <p>
                                        The data they need exists. <strong className="text-foreground">Decades of yield records.
                                            Satellite vegetation maps. Real-time weather feeds. Soil surveys.</strong> But it's all
                                        scattered across government portals, research papers, and private databases — totally
                                        inaccessible to the people who need it most.
                                    </p>
                                    <p>
                                        <strong className="text-agro-green-400">NicheAtlas</strong> was built to change that.
                                        We unified every layer of agricultural intelligence — machine learning, satellite sensing,
                                        live weather, and historical yield data — into a single, fast, explainable platform
                                        that anyone can use.
                                    </p>
                                </div>
                                <div className="mt-8 flex items-center gap-3">
                                    <Link href="/about"
                                        className="flex items-center gap-2 text-sm text-agro-green-400 hover:text-agro-green-300 font-medium transition-colors">
                                        Read the full technical story <ChevronRight className="h-4 w-4" />
                                    </Link>
                                </div>
                            </div>

                            {/* Right: stats grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {stats.map(({ value, label, color }) => (
                                    <div key={label} className="p-6 rounded-2xl border border-border bg-card/80">
                                        <div className={`text-3xl font-extrabold mb-2 ${color}`}>{value}</div>
                                        <p className="text-sm text-muted-foreground leading-snug">{label}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── THE PROBLEMS ─────────────────────────────────────── */}
            <section className="py-24">
                <div className="section-container">
                    <div className="max-w-3xl mx-auto text-center mb-14">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-400 text-xs font-semibold uppercase tracking-wider mb-5">
                            The Problems We Solve
                        </div>
                        <h2 className="text-3xl font-bold mb-4">Four Failures That Cost Farmers Everything</h2>
                        <p className="text-muted-foreground">
                            Each one is solvable with data. None have been solved — until now.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-5xl mx-auto">
                        {problems.map(({ icon: Icon, title, desc }) => (
                            <div key={title} className="flex gap-4 p-6 rounded-2xl border border-border bg-card hover:border-red-500/20 transition-colors">
                                <div className="p-2.5 rounded-xl bg-red-500/10 h-fit shrink-0">
                                    <Icon className="h-5 w-5 text-red-400" />
                                </div>
                                <div>
                                    <h3 className="font-semibold text-base mb-2">{title}</h3>
                                    <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── HOW IT WORKS ─────────────────────────────────────── */}
            <section className="py-24 bg-gradient-to-b from-card/40 to-transparent border-t border-border/50">
                <div className="section-container">
                    <div className="max-w-3xl mx-auto text-center mb-14">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-agro-green-500/10 text-agro-green-400 text-xs font-semibold uppercase tracking-wider mb-5">
                            How It Works
                        </div>
                        <h2 className="text-3xl font-bold mb-4">From Field to Recommendation in Seconds</h2>
                        <p className="text-muted-foreground">
                            No agronomy degree required. Just your field coordinates and soil type.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 max-w-6xl mx-auto">
                        {solution.map(({ step, title, desc }, i) => (
                            <div key={step} className="relative">
                                {i < solution.length - 1 && (
                                    <div className="hidden lg:block absolute top-8 left-full w-full h-px border-t border-dashed border-agro-green-500/20 z-10 translate-x-0" style={{ width: "calc(100% - 2.5rem)", left: "calc(100% - 1.25rem)" }} />
                                )}
                                <div className="p-6 rounded-2xl border border-border bg-card h-full">
                                    <div className="text-3xl font-extrabold text-agro-green-500/30 mb-3">{step}</div>
                                    <h3 className="font-semibold text-sm mb-2">{title}</h3>
                                    <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="text-center mt-10">
                        <Link href="/predict"
                            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-agro-green-500 hover:bg-agro-green-600 text-white font-semibold transition-all shadow-lg shadow-agro-green-500/20 hover:-translate-y-0.5">
                            Try It Now <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                </div>
            </section>

            {/* ── PLATFORM FEATURES ────────────────────────────────── */}
            <section className="py-24">
                <div className="section-container">
                    <div className="max-w-3xl mx-auto text-center mb-14">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-agro-green-500/10 text-agro-green-400 text-xs font-semibold uppercase tracking-wider mb-5">
                            Platform Modules
                        </div>
                        <h2 className="text-3xl font-bold mb-4">Everything in One Dashboard</h2>
                        <p className="text-muted-foreground">Four powerful modules. One unified mission.</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-5xl mx-auto">
                        {features.map(({ icon: Icon, title, desc, href, color, badge, cta }) => (
                            <div key={title} className="group p-6 rounded-2xl border border-border bg-card hover:border-agro-green-500/30 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-agro-green-500/5">
                                <div className="flex items-start justify-between mb-4">
                                    <div className={`p-2.5 rounded-xl bg-gradient-to-br ${color}`}>
                                        <Icon className="h-5 w-5 text-agro-green-400" />
                                    </div>
                                    <span className="text-[10px] px-2 py-0.5 rounded-full border border-agro-green-500/30 text-agro-green-400 font-medium">{badge}</span>
                                </div>
                                <h3 className="font-bold text-base mb-2">{title}</h3>
                                <p className="text-sm text-muted-foreground leading-relaxed mb-4">{desc}</p>
                                <Link href={href}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-agro-green-400 hover:text-agro-green-300 transition-colors">
                                    {cta} <ChevronRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                                </Link>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── TECH STACK ───────────────────────────────────────── */}
            <section className="py-20 bg-card/30 border-y border-border/50">
                <div className="section-container">
                    <div className="text-center mb-10">
                        <h2 className="text-2xl font-bold mb-2">Built on Production-Grade Technology</h2>
                        <p className="text-muted-foreground text-sm">Every component chosen for accuracy, speed, and openness.</p>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 max-w-5xl mx-auto">
                        {techHighlights.map(({ name, icon, detail }) => (
                            <div key={name} className="group p-4 rounded-xl border border-border bg-card hover:border-agro-green-500/30 transition-colors text-center">
                                <div className="text-2xl mb-2">{icon}</div>
                                <div className="text-xs font-bold mb-1">{name}</div>
                                <div className="text-[10px] text-muted-foreground leading-tight opacity-0 group-hover:opacity-100 transition-opacity">{detail}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── FINAL CTA ────────────────────────────────────────── */}
            <section className="py-28">
                <div className="section-container">
                    <div className="max-w-3xl mx-auto text-center">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-agro-green-500/10 text-agro-green-400 text-xs font-semibold uppercase tracking-wider mb-6">
                            Start Now · Free · No Login Required
                        </div>
                        <h2 className="text-4xl sm:text-5xl font-extrabold mb-5 leading-tight">
                            Make Your Next Crop Decision
                            <span className="gradient-text"> with Confidence.</span>
                        </h2>
                        <p className="text-muted-foreground text-lg mb-10 leading-relaxed">
                            Stop guessing. Start predicting. Your soil, your season, your coordinates —
                            let the AI tell you what grows best.
                        </p>
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                            <Link href="/predict"
                                className="group flex items-center gap-2 px-10 py-4 rounded-xl bg-agro-green-500 hover:bg-agro-green-600 text-white font-bold text-lg transition-all shadow-xl shadow-agro-green-500/25 hover:shadow-agro-green-500/40 hover:-translate-y-1">
                                🌾 Predict My Best Crop
                                <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                            </Link>
                            <Link href="/kerala-map"
                                className="flex items-center gap-2 px-8 py-4 rounded-xl border border-border hover:border-agro-green-500/40 bg-card/60 hover:bg-card text-foreground font-semibold transition-all">
                                <Map className="h-4 w-4 text-agro-green-400" />
                                Explore Kerala Map
                            </Link>
                        </div>
                        <p className="mt-6 text-xs text-muted-foreground">
                            Powered by open agricultural data · RandomForest · Weatherstack · Google Earth Engine
                        </p>
                    </div>
                </div>
            </section>

        </div>
    );
}
