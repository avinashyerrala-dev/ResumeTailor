import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "Spline Sans", "ui-sans-serif", "system-ui"],
        display: ["var(--font-display)", "Sora", "ui-sans-serif", "system-ui"],
      },
      colors: {
        ink: "#0f172a",
        mist: "#f8fafc",
        slateblue: "#2f3b70",
        brass: "#b38b4d",
      },
      boxShadow: {
        soft: "0 10px 30px rgba(15, 23, 42, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
