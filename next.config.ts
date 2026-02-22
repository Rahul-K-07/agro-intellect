import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    experimental: {
        optimizePackageImports: ["recharts", "lucide-react", "framer-motion"],
    },
    images: {
        formats: ["image/avif", "image/webp"],
    },
};

export default nextConfig;
