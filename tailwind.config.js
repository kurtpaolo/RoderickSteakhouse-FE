/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: '#0B0B0C',
          950: '#070708',
          900: '#0B0B0C',
          800: '#141416',
          700: '#1E1E22',
        },
        espresso: {
          DEFAULT: '#161412',
          950: '#100E0C',
          900: '#161412',
          800: '#221E1B',
          700: '#322C28',
        },
        brass: {
          DEFAULT: '#C5A059',
          50: '#FAF6EE',
          100: '#F4EBDA',
          200: '#E7D4B2',
          300: '#D7BB87',
          400: '#C5A059',
          500: '#B28C43',
          600: '#8E6E31',
          700: '#6B5224',
          800: '#4A3819',
          900: '#2E220F',
        },
        ivory: {
          DEFAULT: '#F5F2EB',
          muted: '#9E978E',
          dark: '#3A3632',
        }
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"Playfair Display"', 'Georgia', 'serif'],
        cinzel: ['"Cinzel"', '"Cormorant Garamond"', 'serif'],
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'system-ui', 'sans-serif'],
        hegarty: ['"BBH Hegarty"', 'sans-serif'],
        italianno: ['"Italianno"', 'cursive'],
        bacasime: ['"Bacasime Antique"', 'serif'],
        alegreya: ['"Alegreya"', 'Georgia', 'serif'],
        asimovian: ['"Asimovian"', 'sans-serif'],
        stack: ['"Stack Sans Headline"', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
