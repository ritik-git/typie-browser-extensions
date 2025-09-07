/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'typie-blue': '#3B82F6',
        'typie-purple': '#8B5CF6',
        'typie-gray': '#6B7280',
      }
    },
  },
  plugins: [],
}

