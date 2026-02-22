import Link from "next/link";
import { Leaf, Github, Globe } from "lucide-react";

export default function Footer() {
    return (
        <footer className="border-t border-border/50 bg-card/50 mt-auto">
            <div className="section-container py-8">
                <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <Leaf className="h-4 w-4 text-agro-green-400" />
                        <span className="font-semibold text-sm">
                            <span className="gradient-text">Agro</span>Intellect AI
                        </span>
                    </div>
                    <p className="text-xs text-muted-foreground text-center">
                        Powered by LightGBM · Google Earth Engine · Weatherstack API · Kerala &amp; India Agriculture Datasets
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>© 2026 AgroIntellect AI</span>
                    </div>
                </div>
            </div>
        </footer>
    );
}
