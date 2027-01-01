/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./app/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "var(--color-primary)",
        "primary-hover": "var(--color-primary-hover)",
        secondary: "var(--color-secondary)",
        accent: "var(--color-accent)",
        canvas: "var(--color-background)",
        surface: "var(--color-surface)",
        line: "var(--color-border)",
        ink: "var(--color-text)",
        muted: "var(--color-text-muted)",
        "black-1000": "#121212",
        "rose-1000": "#F4EBE7",
        "brown-1000": "#B48F57",
        "green-whatsapp": "#3cc13f",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        "dream-avenue": ["DreamAvenue"],
        sans: ["Roboto", "Helvetica", "Arial", "sans-serif", "Unlock"],
        unlock: ["Unlock", "Roboto"],
      },
      backgroundImage: {
        retrato: "url('/colecao_dia_das_maes_retrato.png')",
        vertical: "url('/colecao_dia_das_maes.png')",
      },
    },
  },
  variants: {
    display: ["group-hover"],
  },
  plugins: [],
};
