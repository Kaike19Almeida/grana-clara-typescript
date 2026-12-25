import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Arial", "sans-serif"],
      },
      colors: {
        ink: "#172820",
        forest: "#195b43",
        mint: "#e9f5ed",
        canvas: "#f6f8f5",
      },
      boxShadow: {
        card: "0 12px 35px rgba(24, 48, 36, 0.055)",
      },
    },
  },
  plugins: [],
};

export default config;
