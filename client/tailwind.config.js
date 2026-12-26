/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#ff5200',
          hover: '#e04800',
          light: '#fff2ed'
        }
      }
    },
  },
  plugins: [],
}
