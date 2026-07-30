/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#0D1B1E",
          100: "#152528",
          200: "#1B2E31",
          300: "#24393D",
          panel: "#152528",
          raised: "#1B2E31",
          border: "rgba(176, 141, 79, 0.2)",
        },
        paper: {
          DEFAULT: "#F6F3EC",
          dim: "#EBE6D9",
        },
        seal: {
          verified: "#2F7A5C",
          flagged: "#C97A2B",
          correction: "#B3503F",
          teal: "#2F7A5C",
        },
        brass: "#B08D4F",
        ledger: {
          text: "#20201C",
          muted: "#6B6558",
        },
        text: {
          primary: "#F6F3EC",
          muted: "rgba(246, 243, 236, 0.6)",
        },
      },
      fontFamily: {
        display: ["Spectral", "serif"],
        body: ["IBM Plex Sans", "sans-serif"],
        mono: ["IBM Plex Mono", "monospace"],
      },
      boxShadow: {
        stamp: "0 1px 0 rgba(176,141,79,0.4), inset 0 0 0 1px rgba(176,141,79,0.35)",
      },
      backgroundImage: {
        ledgerlines:
          "repeating-linear-gradient(180deg, transparent, transparent 27px, rgba(176,141,79,0.08) 28px)",
      },
    },
  },
  plugins: [],
};