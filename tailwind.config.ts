import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ocean: {
          50: "#eef9fb",
          100: "#d5f1f6",
          500: "#1398aa",
          700: "#0f6674",
          900: "#173f48"
        },
        signal: {
          green: "#138a45",
          yellow: "#e8b923",
          red: "#d63b35",
          blue: "#2563eb"
        }
      }
    }
  },
  plugins: []
};

export default config;
