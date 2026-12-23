/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#F0EEF7",
          100: "#DAD5EC",
          200: "#B4A9D8",
          600: "#3B2287",
          700: "#2F1973",
          800: "#24135A",
          900: "#1B0E44",
          950: "#120930",
        },
        topaz: {
          50: "#EAF6FC",
          100: "#CDEAF9",
          200: "#9BD5F3",
          300: "#63BBEB",
          400: "#299DE0",
          500: "#027DC3",
          600: "#0266A0",
          700: "#034F7C",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(18, 9, 48, 0.04), 0 4px 12px rgba(18, 9, 48, 0.04)",
        elevated: "0 8px 28px rgba(18, 9, 48, 0.10)",
      },
    },
  },
  plugins: [],
};
