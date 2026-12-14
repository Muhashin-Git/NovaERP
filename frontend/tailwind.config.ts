import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Display",
          "system-ui",
          "sans-serif",
        ],
        mono: [
          "var(--font-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      colors: {
        brand: {
          50: "#eef2ff",
          100: "#e0e7ff",
          200: "#c7d2fe",
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          900: "#1e1b4b",
        },
        obsidian: {
          950: "#030b09",
          900: "#061310",
          850: "#091b17",
          800: "#0d241f",
          700: "#13322b",
        },
      },
      boxShadow: {
        xs: "0 1px 2px rgba(15, 23, 42, 0.04)",
        apple:
          "0 20px 50px -15px rgba(15, 23, 42, 0.10), 0 0 0 1px rgba(15, 23, 42, 0.04)",
        "apple-dark":
          "0 24px 64px -16px rgba(0, 8, 6, 0.78), 0 0 0 1px rgba(110, 231, 183, 0.09)",
        luminous:
          "0 10px 28px -8px rgba(79, 70, 229, 0.40), 0 2px 6px -1px rgba(79, 70, 229, 0.18)",
        "luminous-emerald":
          "0 10px 28px -8px rgba(0, 106, 78, 0.58), 0 2px 8px -1px rgba(16, 185, 129, 0.28)",
        "card-sm":
          "0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 20px -10px rgba(15, 23, 42, 0.07)",
        "card-dark":
          "0 1px 2px rgba(0, 0, 0, 0.35), 0 12px 32px -12px rgba(0, 8, 6, 0.65)",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        shimmer: "shimmer 2.2s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
