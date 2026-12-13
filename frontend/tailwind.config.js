/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          50: '#0B0C10',
          100: '#131A22',
          200: '#1F2833',
          300: '#232D3B',
        },
        charcoal: {
          700: '#8B96A5',
          800: '#C5C6C7',
          900: '#FFFFFF',
        },
        taupe: {
          400: '#66FCF1',
          500: '#45A29E',
          600: '#66FCF1',
          700: '#45A29E',
        },
        status: {
          greenBg: 'rgba(69, 162, 158, 0.14)',
          greenText: '#66FCF1',
          greenBorder: 'rgba(102, 252, 241, 0.35)',
          amberBg: 'rgba(209, 177, 122, 0.14)',
          amberText: '#D1B17A',
          amberBorder: 'rgba(209, 177, 122, 0.40)',
          redBg: 'rgba(226, 125, 125, 0.14)',
          redText: '#E27D7D',
          redBorder: 'rgba(226, 125, 125, 0.40)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 10px -2px rgba(0, 0, 0, 0.45)',
        elevated: '0 14px 36px -8px rgba(0, 0, 0, 0.65)',
      },
    },
  },
  plugins: [],
};
