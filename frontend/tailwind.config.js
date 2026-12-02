/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f5ff',
          100: '#e0ebff',
          200: '#c7d7fe',
          300: '#a4bcfd',
          400: '#8098f8',
          500: '#6172f3',
          600: '#4e5ba6',
          700: '#3b4382',
          800: '#272d5b',
          900: '#1b1f41',
        },
        accent: {
          50: '#fbf5ff',
          100: '#f5ebff',
          200: '#ecd6ff',
          300: '#ddb5ff',
          400: '#c585ff',
          500: '#aa55ff',
          600: '#8e30e6',
          700: '#7222bf',
          800: '#5c1d97',
          900: '#491a75',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
