/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./public/**/*.html", "./public/js/**/*.js"],
  theme: {
    extend: {
      colors: {
        canvas: "#F6F5F2",
        surface: "#FFFFFF",
        dark: "#161918",
        ink: "#161918",
        muted: "#5E6460",
        subtle: "#DFDDD7",
        accent: "#1F4E3D",
        "accent-hover": "#163A2D",
        "accent-soft": "#E6EFEA",
        danger: "#C83E37"
      },
      fontFamily: {
        display: ["Onest", "system-ui", "-apple-system", "sans-serif"],
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"]
      },
      maxWidth: {
        container: "1920px"
      },
      boxShadow: {
        card: "0 12px 32px rgba(22, 25, 24, 0.08)"
      }
    }
  },
  plugins: []
};
