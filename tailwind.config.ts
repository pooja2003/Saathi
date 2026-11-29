import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#002E6E", hover: "#224585", active: "#001943",
                   on: "#FFFFFF", container: "#D9E2FF", onContainer: "#001943", dim: "#AFC6FF" },
        brand:   { DEFAULT: "#00BAF2", on: "#001943",
                   container: "#C0E8FF", onContainer: "#001E2B", text: "#006686" },
        surface: { DEFAULT: "#FAF9FF", dim: "#DAD9E0",
                   lowest: "#FFFFFF", low: "#F3F3FA", c: "#EEEDF4", high: "#E8E7EF", highest: "#E2E2E9" },
        ink:     { DEFAULT: "#1A1B20", 2: "#424754", 3: "#727785" },
        outline: { DEFAULT: "#727785", variant: "#C2C6D6" },
        inverse: { surface: "#2F3036", on: "#F1F0F7" },
        pos:  { DEFAULT: "#006C4E", container: "#97F5CC", on: "#002115" },
        neg:  { DEFAULT: "#B4271F", container: "#FFDAD5", on: "#410001" },
        warn: { DEFAULT: "#A43D00", container: "#FFDBCD", on: "#360F00" },
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "-apple-system", "Helvetica Neue", "Arial", "sans-serif"],
      },
      fontSize: {
        label: ["11px", { lineHeight: "1.2", letterSpacing: ".07em", fontWeight: "700" }],
        figure: ["32px", { lineHeight: "1.04", letterSpacing: "-.035em", fontWeight: "700" }],
        figureSm: ["22px", { lineHeight: "1.1", letterSpacing: "-.028em", fontWeight: "700" }],
      },
      borderRadius: { xs: "4px", sm: "8px", md: "12px", lg: "16px", xl: "28px" },
      boxShadow: {
        overlay: "0 12px 32px -8px rgb(12 21 36 / .20), 0 0 0 1px rgb(12 21 36 / .06)",
        none: "none",
      },
      transitionTimingFunction: {
        std: "cubic-bezier(.2,0,0,1)",
        decel: "cubic-bezier(.05,.7,.1,1)",
        accel: "cubic-bezier(.3,0,.8,.15)",
      },
      keyframes: {
        riseIn:  { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "none" } },
        growX:   { from: { transform: "scaleX(0)" }, to: { transform: "scaleX(1)" } },
        toastIn: { from: { opacity: "0", transform: "translate(-50%,16px) scale(.96)" },
                   to: { opacity: "1", transform: "translate(-50%,0) scale(1)" } },
        popIn:   { from: { opacity: "0", transform: "scale(.94)" }, to: { opacity: "1", transform: "scale(1)" } },
        statusFlash: { "0%": { backgroundColor: "#C0E8FF" }, "100%": { backgroundColor: "transparent" } },
        breathe: { "0%,100%": { opacity: "1" }, "50%": { opacity: ".45" } },
      },
      animation: {
        riseIn: "riseIn 300ms cubic-bezier(.05,.7,.1,1) both",
        growX: "growX 500ms cubic-bezier(.05,.7,.1,1) both 80ms",
        toastIn: "toastIn 300ms cubic-bezier(.05,.7,.1,1) both",
        popIn: "popIn 250ms cubic-bezier(.05,.7,.1,1) both",
        statusFlash: "statusFlash 600ms cubic-bezier(.2,0,0,1) both",
        breathe: "breathe 1400ms cubic-bezier(.2,0,0,1) infinite",
      },
    },
  },
  plugins: [],
};
export default config;
