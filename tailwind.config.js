/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: [
        "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                background: "hsl(var(--background))",
                foreground: "hsl(var(--foreground))",
                card: {
                    DEFAULT: "hsl(var(--card))",
                    foreground: "hsl(var(--card-foreground))",
                },
                primary: {
                    DEFAULT: "hsl(var(--primary))",
                    foreground: "hsl(var(--primary-foreground))",
                },
                secondary: {
                    DEFAULT: "hsl(var(--secondary))",
                    foreground: "hsl(var(--secondary-foreground))",
                },
                muted: {
                    DEFAULT: "hsl(var(--muted))",
                    foreground: "hsl(var(--muted-foreground))",
                },
                accent: {
                    DEFAULT: "hsl(var(--accent))",
                    foreground: "hsl(var(--accent-foreground))",
                },
                border: "hsl(var(--border))",
                input: "hsl(var(--input))",
                ring: "hsl(var(--ring))",
                "agro-green": {
                    50: "hsl(142,76%,97%)",
                    100: "hsl(141,84%,93%)",
                    200: "hsl(141,79%,85%)",
                    300: "hsl(142,77%,73%)",
                    400: "hsl(142,69%,58%)",
                    500: "hsl(142,71%,45%)",
                    600: "hsl(142,76%,36%)",
                    700: "hsl(142,72%,29%)",
                    800: "hsl(143,64%,24%)",
                    900: "hsl(144,61%,20%)",
                },
                "agro-earth": {
                    100: "hsl(42,60%,92%)",
                    200: "hsl(38,55%,80%)",
                    300: "hsl(35,50%,65%)",
                    400: "hsl(32,48%,50%)",
                    500: "hsl(30,46%,38%)",
                },
            },
            fontFamily: {
                sans: ["var(--font-inter)", "system-ui", "sans-serif"],
            },
            borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
            },
            animation: {
                "fade-up": "fadeUp 0.6s ease-out forwards",
                "pulse-slow": "pulse 3s cubic-bezier(0.4,0,0.6,1) infinite",
                shimmer: "shimmer 2s linear infinite",
            },
            keyframes: {
                fadeUp: {
                    "0%": { opacity: "0", transform: "translateY(20px)" },
                    "100%": { opacity: "1", transform: "translateY(0)" },
                },
                shimmer: {
                    "0%": { backgroundPosition: "-200% 0" },
                    "100%": { backgroundPosition: "200% 0" },
                },
            },
        },
    },
    plugins: [],
};
