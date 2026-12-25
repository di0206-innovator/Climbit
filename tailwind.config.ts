import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
      borderWidth: { 3: "3px" },
      ringWidth: { 3: "3px" },
      rotate: { "1.5": "1.5deg" },
      spacing: { "4.5": "1.125rem", "5.5": "1.375rem", "8.5": "2.125rem" },
    },
  },
  plugins: [],
};
export default config;
