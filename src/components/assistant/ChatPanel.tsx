"use client";

import { useState, useRef, useEffect } from "react";
import { MessageCircle, Loader2, Send, Bot, User, Sprout, ShoppingCart, HelpCircle, Zap } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
  intent?: string;
  timestamp: Date;
}

const INTENT_BADGES: Record<string, { label: string; color: string; icon: React.FC<{ className?: string }> }> = {
  fertilizer_recommendation: { label: "Fertilizer", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30", icon: Sprout },
  find_fertilizer_deals:     { label: "Deal Finder", color: "text-sky-400 bg-sky-500/10 border-sky-500/30", icon: ShoppingCart },
  crop_recommendation:       { label: "Crop Advice", color: "text-agro-green-400 bg-agro-green-500/10 border-agro-green-500/30", icon: Sprout },
  general_query:             { label: "General", color: "text-slate-400 bg-slate-500/10 border-slate-500/30", icon: HelpCircle },
};

const SAMPLE_QUERIES = [
  "What fertilizer should I use for wheat in loamy soil?",
  "Find cheapest Urea near Delhi",
  "I want to grow tomatoes in black soil",
  "Best NPK for rice cultivation?",
];

function formatResult(result: Record<string, unknown>): string {
  if (!result) return "";
  const lines: string[] = [];
  if (result.recommended_fertilizers && Array.isArray(result.recommended_fertilizers)) {
    lines.push(`🌿 Recommended Fertilizers: ${(result.recommended_fertilizers as string[]).join(", ")}`);
  }
  if (result.crop) lines.push(`🌾 Crop: ${result.crop}`);
  if (result.deals && Array.isArray(result.deals)) {
    lines.push(`🛒 Top Deals:`);
    (result.deals as Array<{ store: string; product: string; price: number }>).slice(0, 3).forEach((d, i) => {
      lines.push(`  ${i + 1}. [${d.store}] ${d.product} — ₹${d.price}`);
    });
  }
  if (result.message) lines.push(`💬 ${result.message}`);
  return lines.join("\n");
}

export default function ChatPanel() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hello! I'm your NicheAtlas Assistant powered by TinyLlama. Ask me about fertilizers, crop recommendations, or finding the best deals near you.",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text?: string) {
    const userText = (text ?? input).trim();
    if (!userText || loading) return;
    setInput("");

    const userMsg: Message = { role: "user", content: userText, timestamp: new Date() };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await fetch("http://localhost:8000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userText, full_pipeline: true }),
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const data = await res.json();

      const intent = data.intent ?? "general_query";
      const resultBlock = data.result ?? {};
      const formatted = formatResult(resultBlock);
      const botContent = formatted || "I've processed your request. Please check the Fertilizer Advisor or Deal Finder tabs for detailed results.";

      setMessages((prev) => [...prev, {
        role: "assistant",
        content: botContent,
        intent,
        timestamp: new Date(),
      }]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Connection failed";
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: `⚠️ ${msg}. Make sure the Python server is running on port 8000.`,
        intent: "general_query",
        timestamp: new Date(),
      }]);
    } finally {
      setLoading(false);
    }
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="flex flex-col h-[540px]">
      {/* ── Sample queries ── */}
      <div className="flex flex-wrap gap-2 mb-4">
        {SAMPLE_QUERIES.map((q) => (
          <button key={q} onClick={() => sendMessage(q)}
            className="text-xs px-3 py-1.5 rounded-full bg-muted border border-border hover:border-violet-500/40 hover:text-violet-400 text-muted-foreground transition-all">
            {q}
          </button>
        ))}
      </div>

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 mb-4 min-h-0">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
            {/* Avatar */}
            <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
              msg.role === "user"
                ? "bg-agro-green-500/20 border border-agro-green-500/40"
                : "bg-violet-500/20 border border-violet-500/40"
            }`}>
              {msg.role === "user"
                ? <User className="h-4 w-4 text-agro-green-400" />
                : <Bot className="h-4 w-4 text-violet-400" />}
            </div>

            {/* Bubble */}
            <div className={`flex flex-col gap-1 max-w-[78%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
              {/* Intent badge for assistant */}
              {msg.role === "assistant" && msg.intent && msg.intent !== "general_query" && (() => {
                const badge = INTENT_BADGES[msg.intent];
                if (!badge) return null;
                const Icon = badge.icon;
                return (
                  <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${badge.color}`}>
                    <Icon className="h-2.5 w-2.5" /> {badge.label}
                  </div>
                );
              })()}
              <div className={`rounded-2xl px-4 py-3 text-sm whitespace-pre-line leading-relaxed ${
                msg.role === "user"
                  ? "bg-agro-green-500/15 border border-agro-green-500/25 text-foreground rounded-tr-sm"
                  : "bg-card border border-border/60 text-foreground rounded-tl-sm"
              }`}>
                {msg.content}
              </div>
              <span className="text-[10px] text-muted-foreground/60 px-1">
                {msg.timestamp.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-violet-500/20 border border-violet-500/40 flex items-center justify-center">
              <Bot className="h-4 w-4 text-violet-400" />
            </div>
            <div className="bg-card border border-border/60 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" />
              <span className="text-sm text-muted-foreground">Thinking…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ── Input ── */}
      <div className="flex gap-2 pt-2 border-t border-border/40">
        <div className="relative flex-1">
          <MessageCircle className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground/60 pointer-events-none" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Ask about fertilizers, deals, crops…"
            className="w-full bg-muted border border-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          />
        </div>
        <button onClick={() => sendMessage()} disabled={loading || !input.trim()}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-600 disabled:opacity-50 text-white text-sm font-semibold transition-colors">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Send className="h-4 w-4" /><span className="hidden sm:inline">Send</span></>}
        </button>
      </div>
      <div className="flex items-center gap-1 mt-2 justify-center">
        <Zap className="h-3 w-3 text-violet-400" />
        <span className="text-[10px] text-muted-foreground">Powered by Ollama REST API (TinyLlama) · Keyword AI fallback when Ollama is offline</span>
      </div>
    </div>
  );
}
