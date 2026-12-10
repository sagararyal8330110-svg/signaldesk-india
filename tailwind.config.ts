import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0F172A",
        muted: "#475569",
        line: "#E2E8F0",
        canvas: "#F8FAFC",
      },
    },
  },
  plugins: [],
};

export default config;
