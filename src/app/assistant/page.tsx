"use client";

import { useState } from "react";
import { Sprout, ShoppingCart, MessageCircle, ChevronRight, Sparkles } from "lucide-react";
import FertilizerPanel from "@/components/assistant/FertilizerPanel";
import DealsPanel from "@/components/assistant/DealsPanel";
import ChatPanel from "@/components/assistant/ChatPanel";

const tabs = [
  {
    id: "fertilizer",
    label: "Fertilizer Advisor",
    icon: Sprout,
    description: "Get AI-powered fertilizer recommendations for your crops",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    activeBg: "bg-emerald-500/20 border-emerald-500/40",
  },
  {
    id: "deals",
    label: "Deal Finder",
    icon: ShoppingCart,
    description: "Find the best fertilizer prices across Indian marketplaces",
    color: "text-sky-400",
    bg: "bg-sky-500/10",
    activeBg: "bg-sky-500/20 border-sky-500/40",
  },
  {
    id: "chat",
    label: "AI Assistant",
    icon: MessageCircle,
    description: "Chat with TinyLlama for personalised agricultural guidance",
    color: "text-violet-400",
    bg: "bg-violet-500/10",
    activeBg: "bg-violet-500/20 border-violet-500/40",
  },
];

export default function AssistantPage() {
  const [activeTab, setActiveTab] = useState<"fertilizer" | "deals" | "chat">("fertilizer");
  const active = tabs.find((t) => t.id === activeTab)!;

  return (
    <div className="min-h-screen bg-background">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative py-16 overflow-hidden">
        {/* Ambient glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-agro-green-500/8 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-violet-500/6 rounded-full blur-3xl" />
        </div>
        <div className="section-container relative z-10">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="h-5 w-5 text-agro-green-400" />
            <span className="text-agro-green-400 text-sm font-semibold tracking-widest uppercase">
              Agricultural Intelligence Suite
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4">
            <span className="gradient-text">AI-Powered</span>{" "}
            <span className="text-foreground">Farm Assistant</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl">
            Recommend the right fertilizers, find the best deals online, and get
            personalised guidance through natural language — all in one place.
          </p>
        </div>
      </section>

      {/* ── Tab Selector ─────────────────────────────────────── */}
      <section className="section-container pb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`w-full text-left p-4 rounded-xl border transition-all duration-200 group
                  ${isActive
                    ? `${tab.activeBg} border-opacity-100 shadow-lg`
                    : "border-border/50 hover:border-border bg-card/50 hover:bg-card"
                  }`}
              >
                <div className={`inline-flex p-2 rounded-lg mb-3 ${isActive ? tab.bg : "bg-muted"}`}>
                  <Icon className={`h-5 w-5 ${isActive ? tab.color : "text-muted-foreground"}`} />
                </div>
                <div className="flex items-center justify-between">
                  <span className={`font-semibold text-sm ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
                    {tab.label}
                  </span>
                  <ChevronRight className={`h-4 w-4 transition-transform ${isActive ? `${tab.color} translate-x-0.5` : "text-muted-foreground/50"}`} />
                </div>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  {tab.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Active Panel ─────────────────────────────────────── */}
      <section className="section-container pb-20">
        <div className="rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm overflow-hidden">
          {/* Panel header */}
          <div className={`px-6 py-4 border-b border-border/40 flex items-center gap-3 ${active.bg}`}>
            <active.icon className={`h-5 w-5 ${active.color}`} />
            <span className={`font-semibold ${active.color}`}>{active.label}</span>
          </div>
          {/* Panel body */}
          <div className="p-6">
            {activeTab === "fertilizer" && <FertilizerPanel />}
            {activeTab === "deals" && <DealsPanel />}
            {activeTab === "chat" && <ChatPanel />}
          </div>
        </div>
      </section>
    </div>
  );
}
