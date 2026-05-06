"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Leaf, Menu, X, BarChart2, Map, Brain, Info, Bot, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

const navLinks = [
    { href: "/predict", label: "Predict", icon: Brain },
    { href: "/schemes", label: "Scheme Advisor", icon: Building2 },
    { href: "/analysis", label: "Analysis", icon: BarChart2 },
    { href: "/kerala-map", label: "Kerala Map", icon: Map },
    { href: "/assistant", label: "Assistant", icon: Bot },
    { href: "/about", label: "About", icon: Info },
];


export default function Header() {
    const pathname = usePathname();
    const [isOpen, setIsOpen] = useState(false);

    return (
        <header className="sticky top-0 z-50 backdrop-blur-md bg-background/80 border-b border-border/50">
            <div className="section-container">
                <div className="flex items-center justify-between h-16">
                    {/* Logo */}
                    <Link href="/" className="flex items-center gap-2 group">
                        <div className="p-1.5 rounded-lg bg-agro-green-500/10 group-hover:bg-agro-green-500/20 transition-colors">
                            <Leaf className="h-5 w-5 text-agro-green-400" />
                        </div>
                        <span className="font-bold text-lg tracking-tight">
                            <span className="gradient-text">Niche</span>
                            <span className="text-foreground">Atlas</span>
                        </span>
                    </Link>

                    {/* Desktop Nav */}
                    <nav className="hidden md:flex items-center gap-1">
                        {navLinks.map(({ href, label }) => (
                            <Link
                                key={href}
                                href={href}
                                className={cn(
                                    "px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200",
                                    pathname === href
                                        ? "bg-agro-green-500/15 text-agro-green-400"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                                )}
                            >
                                {label}
                            </Link>
                        ))}
                    </nav>

                    {/* CTA Button */}
                    <div className="hidden md:flex items-center gap-3">
                        <Link
                            href="/predict"
                            className="px-4 py-2 rounded-lg bg-agro-green-500 hover:bg-agro-green-600 text-white text-sm font-semibold transition-colors"
                        >
                            Get Prediction
                        </Link>
                    </div>

                    {/* Mobile menu button */}
                    <button
                        onClick={() => setIsOpen(!isOpen)}
                        className="md:hidden p-2 rounded-lg hover:bg-muted transition-colors"
                    >
                        {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </button>
                </div>

                {/* Mobile Nav */}
                {isOpen && (
                    <div className="md:hidden py-3 pb-4 border-t border-border/50">
                        <nav className="flex flex-col gap-1">
                            {navLinks.map(({ href, label, icon: Icon }) => (
                                <Link
                                    key={href}
                                    href={href}
                                    onClick={() => setIsOpen(false)}
                                    className={cn(
                                        "flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                                        pathname === href
                                            ? "bg-agro-green-500/15 text-agro-green-400"
                                            : "text-muted-foreground hover:text-foreground hover:bg-muted"
                                    )}
                                >
                                    <Icon className="h-4 w-4" />
                                    {label}
                                </Link>
                            ))}
                            <Link
                                href="/predict"
                                onClick={() => setIsOpen(false)}
                                className="mt-2 flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-agro-green-500 hover:bg-agro-green-600 text-white text-sm font-semibold transition-colors"
                            >
                                Get Prediction
                            </Link>
                        </nav>
                    </div>
                )}
            </div>
        </header>
    );
}
