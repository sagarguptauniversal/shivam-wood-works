import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        wood: {
          50: "#FBF6F0",
          100: "#F3E8DB",
          200: "#E5D0B6",
          300: "#CEAB82",
          400: "#B28151",
          500: "#8E5E39",
          600: "#75492B",
          700: "#5A3721",
          800: "#432B1A",
          900: "#322216",
          950: "#21150D",
        },
        brass: {
          100: "#F6EBD4",
          200: "#EBD5A3",
          300: "#D9BA79",
          400: "#BE9B58",
          500: "#A5813E",
          600: "#83652E",
        },
        cream: "#FEF9F5",
        sand: "#E9DFD2",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 12px 36px -12px rgba(50, 34, 22, 0.14)",
        card: "0 2px 10px -2px rgba(50, 34, 22, 0.06), 0 1px 2px rgba(50, 34, 22, 0.04)",
        elevated: "0 20px 50px -20px rgba(33, 21, 13, 0.35)",
        nav: "0 -2px 16px rgba(28, 25, 23, 0.07)",
      },
    },
  },
  plugins: [],
};

export default config;
