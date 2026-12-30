import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"]
      },
      colors: {
        ink: "#0f172a",
        brand: {
          DEFAULT: "#2563eb",
          dark: "#1d4ed8",
          soft: "#eff4ff"
        },
        paper: "rgb(var(--color-paper) / <alpha-value>)",
        slate: "rgb(var(--color-slate) / <alpha-value>)",
        cloud: "rgb(var(--color-cloud) / <alpha-value>)",
        amber: "#F4B740",
        teal: "#23B8A9",
        sky: "#5B8DEF"
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 20px rgba(15, 23, 42, 0.04)",
        lift: "0 2px 4px rgba(15, 23, 42, 0.04), 0 18px 48px rgba(15, 23, 42, 0.10)"
      }
    }
  },
  plugins: []
};

export default config;
