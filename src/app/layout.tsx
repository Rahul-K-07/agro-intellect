import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

const inter = Inter({
    subsets: ["latin"],
    variable: "--font-inter",
    display: "swap",
});

export const metadata: Metadata = {
    title: {
        default: "AgroIntellect AI – Smart Crop Intelligence Platform",
        template: "%s | AgroIntellect AI",
    },
    description:
        "AI-powered agricultural intelligence platform combining LightGBM crop prediction, satellite NDVI data, weather analytics, and historical yield analysis for Kerala and India.",
    keywords: [
        "crop prediction",
        "agricultural AI",
        "Kerala agriculture",
        "NDVI",
        "LightGBM",
        "crop yield analysis",
    ],
};

export default function RootLayout({
    children,
}: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="en" className="dark" suppressHydrationWarning>
            <body className={`${inter.variable} font-sans min-h-screen flex flex-col`}>
                <Header />
                <main className="flex-1">{children}</main>
                <Footer />
            </body>
        </html>
    );
}
