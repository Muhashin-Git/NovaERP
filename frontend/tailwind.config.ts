import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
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
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          900: "#1e1b4b",
        },
      },
      boxShadow: {
        apple:
          "0 20px 50px -15px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(15, 23, 42, 0.04)",
        "apple-dark":
          "0 24px 60px -15px rgba(1, 14, 10, 0.72), 0 0 0 1px rgba(110, 231, 183, 0.10)",
        luminous:
          "0 12px 32px -10px rgba(79, 70, 229, 0.35), 0 2px 6px -1px rgba(79, 70, 229, 0.15)",
        "luminous-emerald":
          "0 12px 32px -10px rgba(0, 106, 78, 0.55), 0 2px 8px -1px rgba(16, 185, 129, 0.28)",
      },
    },
  },
  plugins: [],
};

export default config;
