import colors from "tailwindcss/colors";

const surfaceColors = (family) => Object.fromEntries(
  Object.entries(colors[family]).map(([shade, original]) => [
    shade,
    `rgb(var(--ui-shade-${shade}, ${original.slice(1).match(/../g).map((hex) => parseInt(hex, 16)).join(" ")}) / <alpha-value>)`,
  ]),
);

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        black: "rgb(var(--ui-black, 0 0 0) / <alpha-value>)",
        white: "rgb(var(--ui-white, 255 255 255) / <alpha-value>)",
        zinc: surfaceColors("zinc"),
        neutral: surfaceColors("neutral"),
        gray: surfaceColors("gray"),
      },
      fontFamily: {
        sans: [
          "Inter",
          "Segoe UI",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
